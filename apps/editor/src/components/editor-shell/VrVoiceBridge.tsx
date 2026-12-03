// Push to talk in VR: while the user holds B on the right controller (vrStore.talk), the
// microphone records; on release the speech is written down by the Theras server and sent to
// Ask Theras as a prompt. Mounted only while a VR session runs. Draws nothing: the wrist light
// in the headset shows the state (vrStore.voice).
import { useEffect } from "react";
import { useSnapshot } from "valtio";
import { useVoiceInput } from "@/lib/copilot/voice";
import { vrStore } from "@/lib/game/xr";

export function VrVoiceBridge({ onText }: { onText: (text: string) => void }) {
  const talk = useSnapshot(vrStore).talk;
  const voice = useVoiceInput(onText);
  const { start, stop, state } = voice;

  useEffect(() => {
    if (talk && state === "idle") void start();
    else if (!talk && state === "recording") stop();
  }, [talk, state, start, stop]);

  // The button can be let go while the microphone is still starting.
  useEffect(() => {
    if (state === "recording" && !vrStore.talk) stop();
    vrStore.voice = state;
  }, [state, stop]);

  useEffect(() => {
    if (voice.error) console.warn("[vr] voice:", voice.error);
  }, [voice.error]);

  useEffect(
    () => () => {
      vrStore.voice = "idle";
    },
    []
  );

  return null;
}
