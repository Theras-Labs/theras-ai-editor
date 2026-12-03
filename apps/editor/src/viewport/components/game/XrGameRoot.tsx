// Binds the XR store to the viewport renderer. Loaded and mounted only on a browser that can
// show VR (lib/game/xr.ts), and only in the perspective viewport, so other browsers never run
// it. It is mounted also while game mode is off: the browser lets a page start VR only inside
// a click, and the store must already know the renderer then (the header VR button).
import { useThree } from "@react-three/fiber";
import { XR, type XRStore } from "@react-three/xr";
import { useEffect, type ReactNode } from "react";
import * as THREE from "three";
import { subscribe } from "valtio";
import { vrStore } from "@/lib/game/xr";

export default function XrGameRoot({ store, children }: { store: XRStore; children?: ReactNode }) {
  return (
    <XR store={store}>
      <RestoreSizeAfterVr />
      {children}
    </XR>
  );
}

/**
 * When a VR session ends, three.js puts back the canvas size from the moment VR started. The
 * layout can change in the meantime (game mode hides the editor panels), so the view would keep
 * the old size and leave a black strip. The current size of the viewport is applied again.
 */
function RestoreSizeAfterVr() {
  const gl = useThree((s) => s.gl);
  const get = useThree((s) => s.get);
  useEffect(() => {
    let presenting = vrStore.presenting;
    return subscribe(vrStore, () => {
      if (vrStore.presenting === presenting) return;
      presenting = vrStore.presenting;
      if (presenting) return;
      requestAnimationFrame(() => {
        const { size, camera } = get();
        gl.setSize(size.width, size.height);
        if (camera instanceof THREE.PerspectiveCamera) {
          camera.aspect = size.width / Math.max(1, size.height);
          camera.updateProjectionMatrix();
        }
      });
    });
  }, [gl, get]);
  return null;
}
