import { useEffect, useRef, useState } from "react";
import "@mediapipe/face_detection";
import "@mediapipe/camera_utils";

const FaceDetection = window.FaceDetection;
const Camera = window.Camera;

const ProctorCamera = () => {
  const videoRef = useRef(null);
  const examFinished = useRef(false);

  const headCounter = useRef(0);
  const voiceCounter = useRef(0);

  const [cameraWarnings, setCameraWarnings] = useState(0);
  const [voiceWarnings, setVoiceWarnings] = useState(0);

  useEffect(() => {
    const faceDetection = new FaceDetection({
      locateFile: (file) =>
        `https://cdn.jsdelivr.net/npm/@mediapipe/face_detection/${file}`,
    });

    faceDetection.setOptions({
      model: "short",
      minDetectionConfidence: 0.4, // 🔥 more sensitive
    });

    faceDetection.onResults(onResults);

    const camera = new Camera(videoRef.current, {
      onFrame: async () => {
        await faceDetection.send({ image: videoRef.current });
      },
      width: 640,
      height: 480,
    });

    camera.start();

    startAudioMonitoring();

    document.addEventListener("visibilitychange", handleTabSwitch);

    return () => {
      document.removeEventListener("visibilitychange", handleTabSwitch);
    };
  }, []);

  // 🚀 Instant termination function
  const terminateExam = (reason) => {
    if (examFinished.current) return;

    examFinished.current = true;
    alert(`Exam Auto Submitted due to ${reason}!`);
  };

  const onResults = (results) => {
    if (examFinished.current) return;

    const faces = results.detections;

    console.log("Detected faces:", faces?.length || 0);

    // ❌ NO FACE
    if (!faces || faces.length === 0) {
      handleViolation("NO_FACE");
      return;
    }

    // 🔥 MULTIPLE FACE → INSTANT TERMINATION
    if (faces.length > 1) {
      terminateExam("Multiple Person Detected");
      return;
    }

    // 👤 HEAD MOVEMENT
    const keypoints = faces[0].keypoints;

    if (keypoints && keypoints.length >= 2) {
      const leftEye = keypoints[0];
      const rightEye = keypoints[1];

      const eyeDistance = Math.abs(leftEye.x - rightEye.x);

      if (eyeDistance < 0.05) {
        headCounter.current++;

        if (headCounter.current >= 3) {
          handleViolation("HEAD_MOVEMENT");
          headCounter.current = 0;
        }
      } else {
        headCounter.current = 0;
      }
    }
  };

  const handleViolation = (type) => {
    if (examFinished.current) return;

    console.log("Violation:", type);

    // 🎤 VOICE WARNINGS
    if (type === "VOICE_DETECTED") {
      setVoiceWarnings((prev) => {
        const newCount = prev + 1;

        if (newCount >= 3) {
          terminateExam("Voice Violations");
        }

        return newCount;
      });
    }

    // 📷 CAMERA WARNINGS
    else {
      setCameraWarnings((prev) => {
        const newCount = prev + 1;

        if (newCount >= 3) {
          terminateExam("Camera Violations");
        }

        return newCount;
      });
    }
  };

  const handleTabSwitch = () => {
    if (document.hidden && !examFinished.current) {
      handleViolation("TAB_SWITCH");
    }
  };

  // 🎤 VOICE DETECTION (WORKING VERSION)
  const startAudioMonitoring = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });

      const audioContext = new AudioContext();
      const microphone = audioContext.createMediaStreamSource(stream);
      const analyser = audioContext.createAnalyser();

      analyser.fftSize = 512;
      microphone.connect(analyser);

      const dataArray = new Uint8Array(analyser.fftSize);

      setInterval(() => {
        analyser.getByteTimeDomainData(dataArray);

        let sum = 0;

        for (let i = 0; i < dataArray.length; i++) {
          const value = (dataArray[i] - 128) / 128;
          sum += value * value;
        }

        const volume = Math.sqrt(sum / dataArray.length);

        console.log("Voice Level:", volume);

        // 🔥 tuned threshold
        if (volume > 0.02) {
          voiceCounter.current++;

          if (voiceCounter.current >= 3) {
            handleViolation("VOICE_DETECTED");
            voiceCounter.current = 0;
          }
        } else {
          voiceCounter.current = 0;
        }
      }, 300);
    } catch (error) {
      console.log("Microphone permission denied");
    }
  };

  return (
    <div>
      <video ref={videoRef} autoPlay muted width="400" height="300" />
      <h3>Camera Warnings: {cameraWarnings}</h3>
      <h3>Voice Warnings: {voiceWarnings}</h3>
    </div>
  );
};

export default ProctorCamera;
