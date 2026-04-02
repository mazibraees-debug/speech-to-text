import os
os.environ["TRANSFORMERS_CACHE"] = "/tmp/hf_cache"
import tempfile
import logging
from flask import Flask, render_template, request, jsonify
from transformers import pipeline
from pydub import AudioSegment

# ----------------- Logging -----------------
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# ----------------- Flask app -----------------
app = Flask(__name__, static_folder="static", template_folder="templates")
pipe = None

# ----------------- Load Hugging Face Whisper Tiny (CPU-compatible) -----------------
try:
    model_id = "openai/whisper-tiny.en"
    pipe = pipeline(
        task="automatic-speech-recognition",
        model=model_id,
        device="cpu",
        return_timestamps=True  # required for long audio
    )
    logger.info("✅ Whisper Tiny.en model loaded successfully")

except Exception as e:
    logger.error(f"❌ Failed to load model: {str(e)}", exc_info=True)
    pipe = None

# ----------------- Allowed audio formats -----------------
ALLOWED_EXTENSIONS = {"wav", "mp3", "m4a", "ogg", "webm", "flac"}

def allowed_file(filename):
    return "." in filename and filename.rsplit(".", 1)[1].lower() in ALLOWED_EXTENSIONS

# ----------------- Routes -----------------
@app.route("/")
def index():
    return render_template("index.html")

@app.route("/transcribe", methods=["POST"])
def transcribe():
    if pipe is None:
        return jsonify({"error": "Model not loaded"}), 500

    if "file" not in request.files:
        return jsonify({"error": "No file uploaded"}), 400

    file = request.files["file"]

    if file.filename == "":
        return jsonify({"error": "No selected file"}), 400

    if not allowed_file(file.filename):
        return jsonify({"error": "Invalid file format"}), 400

    # ---------------- Save uploaded file temporarily ----------------
    file_ext = os.path.splitext(file.filename)[1]
    with tempfile.NamedTemporaryFile(delete=False, suffix=file_ext) as tmp:
        file.save(tmp.name)
        input_path = tmp.name
        output_path = tmp.name.rsplit(".",1)[0] + ".wav"

    try:
        # ---------------- Convert to WAV using system ffmpeg ----------------
        sound = AudioSegment.from_file(input_path)
        sound.export(output_path, format="wav")

        # ---------------- Transcribe using Whisper ----------------
        result = pipe(output_path)
        transcription = result.get("text", "").strip() if isinstance(result, dict) else str(result)

        if not transcription:
            transcription = "[No speech detected]"

        return jsonify({"text": transcription})

    except Exception as e:
        logger.error("❌ Transcription failed", exc_info=True)
        return jsonify({"error": f"Transcription failed: {str(e)}"}), 500

    finally:
        # ---------------- Clean up temp files ----------------
        for path in [input_path, output_path]:
            if os.path.exists(path):
                try:
                    os.unlink(path)
                except:
                    pass

# ----------------- Run Flask -----------------
if __name__ == "__main__":
    app.run(debug=True, host="0.0.0.0", port=7860)
