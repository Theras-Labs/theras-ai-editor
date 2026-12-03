// The VR rig in game mode: the XR origin (the user's feet) follows the player body, and the
// controllers drive the player. Mounted only inside the XR root (a VR browser, game mode on).
//
// Controls (Meta Quest layout):
// - left stick: walk (relative to where the head looks); left stick click or left grip: run
// - right stick left or right: turn 30 degrees (snap turn, no smooth turning, for comfort)
// - A: jump. Right trigger: push the object the right controller points at.
// - B (hold): talk to Theras. Let go: the speech goes to Ask Theras as a prompt.
// A light on the left wrist shows Theras: red = listening, amber = writing the speech down,
// pulsing green = building, dim = ready.
import { useFrame, useThree } from "@react-three/fiber";
import { XROrigin, XRSpace, useXRInputSourceState } from "@react-three/xr";
import { useEffect, useRef } from "react";
import * as THREE from "three";
import { getXrStore, vrFireRay, vrInput, vrStore } from "@/lib/game/xr";

const DEADZONE = 0.15;
const TURN_STEP = Math.PI / 6;
const TURN_ARM = 0.3;
const TURN_FIRE = 0.6;

type ControllerState = {
  type: "controller";
  inputSource: XRInputSource;
  gamepad: Record<string, { state: string; xAxis?: number; yAxis?: number } | undefined>;
  object?: THREE.Object3D;
};

/** The controller of one hand from the XR store (read every frame, no React state). */
function controllerOf(hand: XRHandedness): ControllerState | undefined {
  const states = getXrStore()?.getState().inputSourceStates ?? [];
  return states.find((s: { type: string; inputSource: XRInputSource }) => s.type === "controller" && s.inputSource.handedness === hand) as
    | ControllerState
    | undefined;
}

const pressed = (c: ControllerState | undefined, id: string) => c?.gamepad[id]?.state === "pressed";
const dead = (v: number) => (Math.abs(v) < DEADZONE ? 0 : v);

const tmpFeet = new THREE.Vector3();
const tmpQuat = new THREE.Quaternion();

export default function VrRig({
  feet,
  startYaw,
  input
}: {
  /** The feet position of the player now (world). */
  feet: (target: THREE.Vector3) => THREE.Vector3 | null;
  /** The direction to face at the start (radians, 0 = toward -z). */
  startYaw: number;
  /** Read the controllers (false while the scene is still being wrapped). */
  input: boolean;
}) {
  const origin = useRef<THREE.Group>(null);
  const gl = useThree((s) => s.gl);
  const turn = useRef({ yaw: startYaw, armed: true, offset: new THREE.Vector3() });
  const trigger = useRef(false);

  useEffect(() => {
    turn.current.yaw = startYaw;
    turn.current.offset.set(0, 0, 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useFrame(() => {
    const group = origin.current;
    if (!group) return;
    const t = turn.current;

    if (input && vrStore.presenting) {
      const left = controllerOf("left");
      const right = controllerOf("right");
      const stick = left?.gamepad["xr-standard-thumbstick"];
      vrInput.moveX = dead(stick?.xAxis ?? 0);
      // Gamepad up is -1; forward is + for the player.
      vrInput.moveY = -dead(stick?.yAxis ?? 0);
      vrInput.run = pressed(left, "xr-standard-thumbstick") || pressed(left, "xr-standard-squeeze");
      vrInput.jump = pressed(right, "a-button");
      const talk = pressed(right, "b-button");
      if (vrStore.talk !== talk) vrStore.talk = talk;

      const fire = pressed(right, "xr-standard-trigger");
      if (fire && !trigger.current && right?.object) {
        right.object.getWorldPosition(vrFireRay.origin);
        right.object.getWorldQuaternion(tmpQuat);
        vrFireRay.direction.set(0, 0, -1).applyQuaternion(tmpQuat);
        vrInput.fire = true;
      }
      trigger.current = fire;

      // Snap turn around the head, so the view turns in place.
      const rx = right?.gamepad["xr-standard-thumbstick"]?.xAxis ?? 0;
      if (Math.abs(rx) < TURN_ARM) t.armed = true;
      else if (t.armed && Math.abs(rx) > TURN_FIRE) {
        t.armed = false;
        const head = gl.xr.getCamera().position;
        const before = new THREE.Vector3(head.x, 0, head.z).applyAxisAngle(THREE.Object3D.DEFAULT_UP, t.yaw);
        t.yaw -= Math.sign(rx) * TURN_STEP;
        const after = new THREE.Vector3(head.x, 0, head.z).applyAxisAngle(THREE.Object3D.DEFAULT_UP, t.yaw);
        t.offset.add(before).sub(after);
      }
    }

    const at = feet(tmpFeet);
    if (at) group.position.copy(at).add(t.offset);
    group.rotation.set(0, t.yaw, 0);
  });

  return (
    <XROrigin ref={origin}>
      <WristLight />
    </XROrigin>
  );
}

const LIGHT_COLORS = {
  ready: new THREE.Color("#2dd4bf"),
  recording: new THREE.Color("#f43f5e"),
  transcribing: new THREE.Color("#f59e0b"),
  busy: new THREE.Color("#34d399")
};

/** A small light on the back of the left wrist that shows what Theras does. */
function WristLight() {
  const left = useXRInputSourceState("controller", "left");
  const mesh = useRef<THREE.Mesh>(null);
  const material = useRef<THREE.MeshBasicMaterial>(null);

  useFrame(({ clock }) => {
    if (!mesh.current || !material.current) return;
    const t = clock.elapsedTime;
    const voice = vrStore.voice;
    let color = LIGHT_COLORS.ready;
    let pulse = 0.55;
    if (vrStore.talk || voice === "recording") {
      color = LIGHT_COLORS.recording;
      pulse = 0.75 + Math.sin(t * 10) * 0.25;
    } else if (voice === "transcribing") {
      color = LIGHT_COLORS.transcribing;
      pulse = 0.7 + Math.sin(t * 6) * 0.3;
    } else if (vrStore.aiBusy) {
      color = LIGHT_COLORS.busy;
      pulse = 0.6 + Math.sin(t * 4) * 0.4;
    }
    material.current.color.copy(color).multiplyScalar(pulse);
    mesh.current.scale.setScalar(0.85 + pulse * 0.3);
  });

  if (!left?.inputSource.gripSpace) return null;
  return (
    <XRSpace space={left.inputSource.gripSpace}>
      <mesh position={[0, 0.035, 0.07]} ref={mesh}>
        <sphereGeometry args={[0.012, 16, 12]} />
        <meshBasicMaterial ref={material} toneMapped={false} />
      </mesh>
    </XRSpace>
  );
}
