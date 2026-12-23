import * as THREE from 'three';

export class CameraController {
  constructor(scene, aspect) {
    this.camera = new THREE.PerspectiveCamera(75, aspect, 0.1, 500);
    this.camera.position.set(0, 30, 15);
    this.mode = 'third'; // 'first' | 'third'
    this._tmpOff = new THREE.Vector3();
    this._tmpTarget = new THREE.Vector3();
    this._tmpQuat = new THREE.Quaternion();
  }

  toggleMode() {
    this.mode = this.mode === 'third' ? 'first' : 'third';
    return this.mode;
  }

  setMode(mode) {
    this.mode = mode;
  }

  update(droneMesh, droneQuat, dt) {
    const p = droneMesh.position;
    const q = this._tmpQuat.copy(droneQuat);

    if (this.mode === 'third') {
      // Offset behind and above, relative to drone orientation
      const offset = this._tmpOff.set(0, 2.5, 6.0);
      offset.applyQuaternion(q);
      const target = this._tmpTarget.set(p.x + offset.x, p.y + offset.y, p.z + offset.z);
      this.camera.position.lerp(target, 1 - Math.pow(0.001, dt));
      this.camera.lookAt(p.x, p.y + 0.5, p.z);
    } else {
      // First person: at drone's front
      const camOffset = this._tmpOff.set(0, 0.15, -0.6);
      camOffset.applyQuaternion(q);
      this.camera.position.set(p.x + camOffset.x, p.y + camOffset.y, p.z + camOffset.z);

      const lookDir = new THREE.Vector3(0, 0, -10).applyQuaternion(q);
      this.camera.lookAt(p.x + lookDir.x, p.y + lookDir.y + 0.15, p.z + lookDir.z);
    }
  }

  resize(w, h) {
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }
}

// ── Video recorder ─────────────────────────────────────
export class VideoRecorder {
  constructor(canvas, audioManager) {
    this.canvas = canvas;
    this.audioManager = audioManager;
    this.recorder = null;
    this.chunks = [];
    this.isRecording = false;
  }

  _pickMime() {
    const types = [
      'video/webm;codecs=vp9,opus',
      'video/webm;codecs=vp8,opus',
      'video/webm;codecs=vp9',
      'video/webm',
      'video/mp4',
    ];
    for (const t of types) {
      if (window.MediaRecorder && MediaRecorder.isTypeSupported(t)) return t;
    }
    return '';
  }

  start() {
    if (this.isRecording) return false;
    const mime = this._pickMime();
    if (!mime) {
      alert('MediaRecorder غير مدعوم في متصفحك / MediaRecorder not supported');
      return false;
    }

    const videoStream = this.canvas.captureStream(30);
    let combinedStream = videoStream;

    const audioStream = this.audioManager.getAudioStream && this.audioManager.getAudioStream();
    if (audioStream && audioStream.getAudioTracks().length > 0) {
      combinedStream = new MediaStream([
        ...videoStream.getVideoTracks(),
        ...audioStream.getAudioTracks(),
      ]);
    }

    try {
      this.recorder = new MediaRecorder(combinedStream, {
        mimeType: mime,
        videoBitsPerSecond: 4_000_000,
      });
    } catch (e) {
      console.error(e);
      alert('فشل بدء التسجيل / Failed to start recording');
      return false;
    }

    this.chunks = [];
    this.recorder.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) this.chunks.push(e.data);
    };
    this.recorder.onstop = () => {
      const blob = new Blob(this.chunks, { type: mime });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `drone-${Date.now()}.${mime.includes('mp4') ? 'mp4' : 'webm'}`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 5000);
    };

    this.recorder.start();
    this.isRecording = true;
    return true;
  }

  stop() {
    if (!this.isRecording) return;
    this.recorder.stop();
    this.isRecording = false;
  }

  toggle() {
    if (this.isRecording) { this.stop(); return false; }
    return this.start();
  }
}