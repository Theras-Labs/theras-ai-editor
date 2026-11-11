---
inclusion: always
---

# Product: Theras AI

Theras AI is a 3D world editor that runs in the browser. The user describes a scene with text, voice, an image, or a point in the scene. The editor builds the scene and the user can walk through it with physics.

Theras AI is developed by Theras Labs, Inc. It is open source under the MIT License.

## Core design rule

The model does not place geometry for a build. The model reads the request and writes a short brief. Code that knows spacing, scale and style builds the scene. Do not change this split.

## Harness rules (enforced in code)

1. A build stores a site record with real numbers. The next request reads it.
2. The editor asks before a big build: scope, place and taste belong to the user.
3. A build must fit the scene: lots, roads, skyline height and ground.

Details: `docs/plans/realtime-ai-harness.md` and `docs/procedural-generation.md`.

## Users

Creators who want a 3D scene or a small game without modeling by hand.
