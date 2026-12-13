/**
 * The in-call media room (LiveKit, the engine under Wibe Chat calls).
 * Same as Wibe's <CallRoom>, plus two things it lacks:
 * - tells us when any camera is on, so a voice call can grow into a full video view
 * - reports camera/mic failures (blocked permission, camera busy), common on phones
 */
import { useEffect } from 'react';
import { LiveKitRoom, VideoConference, useTracks } from '@livekit/components-react';
import { MediaDeviceFailure, Track } from 'livekit-client';

function CameraWatcher({ onChange }: { onChange: (on: boolean) => void }) {
  const cams = useTracks([Track.Source.Camera], { onlySubscribed: false });
  const on = cams.some((t) => t.publication && !t.publication.isMuted);
  useEffect(() => onChange(on), [on, onChange]);
  return null;
}

export function deviceErrorText(failure?: MediaDeviceFailure, kind?: MediaDeviceKind): string {
  const what = kind === 'audioinput' ? 'microphone' : 'camera';
  if (failure === MediaDeviceFailure.PermissionDenied)
    return `Your browser blocked the ${what}. Allow it in the site settings (tap the lock icon next to the address), then try again.`;
  if (failure === MediaDeviceFailure.NotFound) return `No ${what} was found on this device.`;
  if (failure === MediaDeviceFailure.DeviceInUse) return `Your ${what} is being used by another app. Close it and try again.`;
  return `Couldn't start the ${what}. Please try again.`;
}

export function PulseCallRoom({
  token,
  serverUrl,
  video,
  onLeave,
  onCameraChange,
  onDeviceError,
  style,
}: {
  token: string;
  serverUrl: string;
  video: boolean;
  onLeave: () => void;
  onCameraChange: (on: boolean) => void;
  onDeviceError: (message: string) => void;
  style?: React.CSSProperties;
}) {
  return (
    <LiveKitRoom
      token={token}
      serverUrl={serverUrl}
      connect
      video={video ? { facingMode: 'user' } : false}
      audio
      onDisconnected={onLeave}
      onMediaDeviceFailure={(failure, kind) => onDeviceError(deviceErrorText(failure, kind))}
      data-lk-theme="default"
      className="wc-call-room"
      style={style}
    >
      <VideoConference />
      <CameraWatcher onChange={onCameraChange} />
    </LiveKitRoom>
  );
}
