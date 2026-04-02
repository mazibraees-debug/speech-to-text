let mediaRecorder;
let audioChunks = [];

const recordBtn = document.getElementById('recordBtn');
const stopBtn   = document.getElementById('stopBtn');
const uploadBtn = document.getElementById('uploadBtn');
const audioFileInput = document.getElementById('audioFile');
const resultDiv = document.getElementById('result');
const statusDiv = document.getElementById('status');
const waveContainer = document.getElementById('waveContainer');

// ───────────────────────────────────────────────
// Recording from Microphonepyt
// ───────────────────────────────────────────────
recordBtn.addEventListener('click', async () => {
    try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        mediaRecorder = new MediaRecorder(stream);
        audioChunks = [];

        mediaRecorder.ondataavailable = e => audioChunks.push(e.data);

        mediaRecorder.onstop = async () => {
            const audioBlob = new Blob(audioChunks, { type: 'audio/webm' });
            const formData = new FormData();
            formData.append('file', audioBlob, 'recording.webm');

            showStatus("Transcribing your voice...", "normal");
            resultDiv.textContent = "Processing your audio... Please wait.";

            try {
                const response = await fetch('/transcribe', {
                    method: 'POST',
                    body: formData
                });

                const data = await response.json();

                if (data.error) {
                    showStatus(`Error: ${data.error}`, "error");
                    resultDiv.textContent = `❌ ${data.error}`;
                } else {
                    showStatus("Transcription complete! 🎉", "success");
                    resultDiv.textContent = data.text || "(No speech detected)";
                }
            } catch (err) {
                showStatus(`Failed: ${err.message}`, "error");
                resultDiv.textContent = `❌ Failed to connect to server: ${err.message}`;
            }
        };

        mediaRecorder.start();
        recordBtn.disabled = true;
        stopBtn.disabled = false;
        waveContainer.style.display = 'flex';
        showStatus("Recording... Speak clearly now!", "normal");
    } catch (err) {
        showStatus("Microphone access denied or not available.", "error");
    }
});

stopBtn.addEventListener('click', () => {
    if (mediaRecorder && mediaRecorder.state !== 'inactive') {
        mediaRecorder.stop();
        recordBtn.disabled = false;
        stopBtn.disabled = true;
        waveContainer.style.display = 'none';
        showStatus("Recording stopped. Transcribing now...", "normal");
    }
});

// ───────────────────────────────────────────────
// File Upload Transcription
// ───────────────────────────────────────────────
uploadBtn.addEventListener('click', async () => {
    const file = audioFileInput.files[0];
    if (!file) {
        showStatus("Please select an audio file first!", "error");
        return;
    }

    const formData = new FormData();
    formData.append('file', file);

    showStatus(`Transcribing "${file.name}"...`, "normal");
    resultDiv.textContent = "Processing your file...";

    try {
        const response = await fetch('/transcribe', { method: 'POST', body: formData });
        const data = await response.json();

        if (data.error) {
            showStatus(`Error: ${data.error}`, "error");
            resultDiv.textContent = `❌ ${data.error}`;
        } else {
            showStatus("Transcription complete! 🎉", "success");
            resultDiv.textContent = data.text || "(No speech detected)";
        }
    } catch (err) {
        showStatus(`Failed: ${err.message}`, "error");
        resultDiv.textContent = `❌ ${err.message}`;
    }
});

// ───────────────────────────────────────────────
// Helper: Show status with color
// ───────────────────────────────────────────────
function showStatus(message, type = "normal") {
    statusDiv.textContent = message;
    statusDiv.className = ""; // reset
    if (type === "success") statusDiv.classList.add("success");
    if (type === "error")   statusDiv.classList.add("error");
}