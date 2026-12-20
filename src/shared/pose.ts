/**
 * Body tracking from the camera, for the frog mirror. Uses Google's MediaPipe
 * pose model, loaded only when a student turns the mirror on. The model and
 * its runtime come from Google's and jsDelivr's servers; nothing from the
 * camera leaves the device.
 */
import type {PoseLandmarker} from '@mediapipe/tasks-vision';

const VERSION = '0.10.21';
const WASM = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${VERSION}/wasm`;
const MODEL = 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task';

let loading: Promise<PoseLandmarker> | null = null;

export function loadPose(): Promise<PoseLandmarker> {
  loading ??= (async () => {
    const {FilesetResolver, PoseLandmarker} = await import('@mediapipe/tasks-vision');
    const files = await FilesetResolver.forVisionTasks(WASM);
    return PoseLandmarker.createFromOptions(files, {
      baseOptions: {modelAssetPath: MODEL, delegate: 'GPU'},
      runningMode: 'VIDEO',
      numPoses: 1,
    });
  })().catch(e => {
    loading = null;
    throw e;
  });
  return loading;
}

/** A tracked point, 0 to 1 across the camera picture, already mirrored so it moves like a mirror. */
export type Point = {x: number; y: number; seen: number};

/** The body points the frog uses, by MediaPipe's numbering. */
export const BODY = {nose: 0, leftEar: 7, rightEar: 8, leftShoulder: 11, rightShoulder: 12, leftElbow: 13, rightElbow: 14, leftWrist: 15, rightWrist: 16, leftHip: 23, rightHip: 24} as const;
