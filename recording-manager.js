// recording-manager.js - Audio Recording Management
class RecordingManager {
    constructor() {
        this.mediaRecorder = null;
        this.audioChunks = [];
        this.isRecording = false;
        this.recordingStartTime = null;
        this.recordingTimer = null;
        
        this.checkSupport();
    }

    // Check if recording is supported
    isRecordingSupported() {
        return !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.MediaRecorder);
    }

    // Check support and initialize
    checkSupport() {
        if (!this.isRecordingSupported()) {
            console.warn('Audio recording not supported in this browser');
            return false;
        }
        return true;
    }

    // Start recording
    async startRecording() {
        if (!this.checkSupport()) {
            throw new Error('Audio recording is not supported in your browser');
        }

        if (this.isRecording) {
            throw new Error('Recording is already in progress');
        }

        try {
            // Request microphone permission
            const stream = await navigator.mediaDevices.getUserMedia({ 
                audio: {
                    echoCancellation: true,
                    noiseSuppression: true,
                    sampleRate: 44100,
                    channelCount: 1
                } 
            });

            // Initialize MediaRecorder
            this.mediaRecorder = new MediaRecorder(stream, {
                mimeType: this.getSupportedMimeType()
            });

            this.audioChunks = [];
            this.isRecording = true;
            this.recordingStartTime = Date.now();

            // Setup event handlers
            this.mediaRecorder.ondataavailable = (event) => {
                if (event.data.size > 0) {
                    this.audioChunks.push(event.data);
                }
            };

            this.mediaRecorder.onstop = this.handleRecordingStop.bind(this);
            this.mediaRecorder.onerror = (event) => {
                console.error('MediaRecorder error:', event.error);
                this.stopRecording();
                throw new Error('Recording failed: ' + event.error.message);
            };

            // Start recording
            this.mediaRecorder.start(1000); // Collect data every second

            // Start timer
            this.startRecordingTimer();

            console.log('Recording started successfully');

        } catch (error) {
            console.error('Error starting recording:', error);
            
            if (error.name === 'NotAllowedError') {
                throw new Error('Microphone access denied. Please allow microphone permissions to record audio.');
            } else if (error.name === 'NotFoundError') {
                throw new Error('No microphone found. Please check your audio device.');
            } else {
                throw new Error('Failed to start recording: ' + error.message);
            }
        }
    }

    // Stop recording
    async stopRecording() {
        if (!this.isRecording || !this.mediaRecorder) {
            throw new Error('No recording in progress');
        }

        try {
            // Stop recording
            this.mediaRecorder.stop();
            this.isRecording = false;

            // Stop all tracks
            this.mediaRecorder.stream.getTracks().forEach(track => track.stop());

            // Clear timer
            if (this.recordingTimer) {
                clearInterval(this.recordingTimer);
                this.recordingTimer = null;
            }

            console.log('Recording stopped');

        } catch (error) {
            console.error('Error stopping recording:', error);
            throw new Error('Failed to stop recording');
        }
    }

    // Handle recording stop
    handleRecordingStop() {
        const duration = Date.now() - this.recordingStartTime;
        
        // Create blob from audio chunks
        const audioBlob = new Blob(this.audioChunks, { 
            type: this.mediaRecorder.mimeType || 'audio/webm' 
        });

        // Create object URL
        const audioUrl = URL.createObjectURL(audioBlob);

        // Prepare recording data
        const recordingData = {
            blob: audioBlob,
            url: audioUrl,
            duration: duration,
            size: audioBlob.size,
            mimeType: this.mediaRecorder.mimeType || 'audio/webm',
            timestamp: new Date().toISOString()
        };

        // Dispatch event
        const event = new CustomEvent('recordingComplete', { 
            detail: recordingData 
        });
        document.dispatchEvent(event);

        // Cleanup
        this.audioChunks = [];
        this.mediaRecorder = null;
        this.recordingStartTime = null;

        console.log('Recording completed:', recordingData);
    }

    // Start recording timer
    startRecordingTimer() {
        this.recordingTimer = setInterval(() => {
            if (this.isRecording) {
                const elapsed = Date.now() - this.recordingStartTime;
                
                // Check maximum duration
                if (elapsed >= APP_CONFIG.app.maxRecordingDuration) {
                    console.log('Maximum recording duration reached');
                    this.stopRecording();
                    return;
                }

                // Update UI if needed
                this.updateRecordingTimer(elapsed);
            }
        }, 1000);
    }

    // Update recording timer in UI
    updateRecordingTimer(elapsed) {
        const recordingStatus = document.getElementById('recording-status');
        if (recordingStatus) {
            recordingStatus.textContent = `Recording... ${this.formatDuration(elapsed)}`;
        }
    }

    // Get supported MIME type
    getSupportedMimeType() {
        const types = [
            'audio/webm;codecs=opus',
            'audio/webm',
            'audio/mp4',
            'audio/ogg;codecs=opus'
        ];

        for (const type of types) {
            if (MediaRecorder.isTypeSupported(type)) {
                return type;
            }
        }

        return ''; // Browser will choose default
    }

    // Format duration
    formatDuration(milliseconds) {
        const seconds = Math.floor(milliseconds / 1000);
        const minutes = Math.floor(seconds / 60);
        const remainingSeconds = seconds % 60;
        
        return `${minutes.toString().padStart(2, '0')}:${remainingSeconds.toString().padStart(2, '0')}`;
    }

    // Format file size
    formatFileSize(bytes) {
        if (bytes === 0) return '0 Bytes';
        
        const k = 1024;
        const sizes = ['Bytes', 'KB', 'MB', 'GB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        
        return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
    }

    // Save recording to server (placeholder implementation)
    async saveRecordingToServer(recordingData) {
        try {
            // This is a placeholder - implement your server upload logic here
            console.log('Saving recording to server:', recordingData);
            
            // Example: Upload to Supabase storage
            /*
            const { data, error } = await supabase.storage
                .from('recordings')
                .upload(`incident-${Date.now()}.webm`, recordingData.blob);
            
            if (error) throw error;
            return { success: true, url: data.path };
            */
            
            return { success: true, url: recordingData.url };
            
        } catch (error) {
            console.error('Error saving recording:', error);
            return { success: false, error: error.message };
        }
    }

    // Download recording
    downloadRecording(recordingData, filename = 'recording') {
        const extension = this.getFileExtension(recordingData.mimeType);
        const fullFilename = `${filename}-${Date.now()}.${extension}`;
        
        const link = document.createElement('a');
        link.href = recordingData.url;
        link.download = fullFilename;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    }

    // Get file extension from MIME type
    getFileExtension(mimeType) {
        const extensions = {
            'audio/webm': 'webm',
            'audio/mp4': 'mp4',
            'audio/ogg': 'ogg',
            'audio/wav': 'wav'
        };
        
        return extensions[mimeType] || 'audio';
    }

    // Cleanup resources
    destroy() {
        if (this.isRecording) {
            this.stopRecording().catch(console.error);
        }
        
        if (this.recordingTimer) {
            clearInterval(this.recordingTimer);
        }
        
        // Revoke object URLs
        this.audioChunks = [];
    }

    // Get recording status
    getRecordingStatus() {
        return {
            isRecording: this.isRecording,
            duration: this.isRecording ? Date.now() - this.recordingStartTime : 0,
            startTime: this.recordingStartTime
        };
    }

    // Check if recording is too long
    isRecordingTooLong() {
        if (!this.isRecording) return false;
        
        const elapsed = Date.now() - this.recordingStartTime;
        return elapsed >= APP_CONFIG.app.maxRecordingDuration;
    }

    // Get time remaining
    getTimeRemaining() {
        if (!this.isRecording) return 0;
        
        const elapsed = Date.now() - this.recordingStartTime;
        return Math.max(0, APP_CONFIG.app.maxRecordingDuration - elapsed);
    }
}

// Create global instance
const recordingManager = new RecordingManager();