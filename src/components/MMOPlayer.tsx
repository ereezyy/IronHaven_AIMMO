import React, { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { useKeyboardControls } from '@react-three/drei';
import * as THREE from 'three';
import {
  RigidBody,
  CapsuleCollider,
  useRapier,
  type RapierRigidBody,
} from '@react-three/rapier';
import CharacterModel from './CharacterModel';
import { gameAudio } from '../lib/gameAudio';
import { useGameStore } from '../store/gameState';
import {
  PLAYER_CAPSULE,
  CHARACTER_CONTROLLER,
  PLAYER_MOTION,
} from '../game/physicsColliders';
import { approachSpeed, canJump, COYOTE_TIME, runSpeed } from '../game/runner';
import {
  LOOK_PITCH_MAX,
  LOOK_PITCH_MIN,
  readMouseSensitivity,
} from '../game/mouseSettings';
import { bindMouseLook } from '../game/mouseLook';
import { inputGate } from '../game/inputGate';
import { frameTimeScale } from '../game/feedback';
import type { GearLevel, ArchetypeId } from '../game/character';
import type { AvatarParts } from '../game/avatarParts';

interface MMOPlayerProps {
  playerId: string;
  aiming: React.MutableRefObject<boolean>;
  onLook: (active: boolean) => void;
  pitchRef: React.MutableRefObject<number>;
  onUpdate: (position: THREE.Vector3, rotation: number) => void;
  flashApi?: React.MutableRefObject<(() => void) | null>;
  /** Pulse the fire-aim pose (weapon raises off the hip). */
  fireApi?: React.MutableRefObject<(() => void) | null>;
  /** Live stamina written every frame for the HUD (no React re-render). */
  staminaRef?: React.MutableRefObject<number>;
  /** Live ground speed written every frame (FOV / feedback). */
  speedOutRef?: React.MutableRefObject<number>;
  tint?: string;
  accent?: string;
  accent2?: string;
  skinTone?: string;
  gear?: GearLevel;
  archetype?: ArchetypeId;
  bodyScale?: number;
  /** Equipped modular GLB parts (Stage E). */
  parts?: AvatarParts;
  /** Hide mesh while driving a vehicle. */
  hiddenRef?: React.MutableRefObject<boolean>;
  /** When true, skip locomotion (vehicle owns position). */
  drivingRef?: React.MutableRefObject<boolean>;
  /** Snap back after vehicle exit / respawn. */
  externalPosRef?: React.MutableRefObject<THREE.Vector3>;
  /** When true, locomotion stops and the model plays the death collapse. */
  deadRef?: React.MutableRefObject<boolean>;
  /** DEV QA: set yaw/pitch without pointer movement. */
  lookApi?: React.MutableRefObject<{
    set: (yaw: number, pitch?: number) => void;
    get: () => { yaw: number; pitch: number };
  } | null>;
  /** DEV QA: teleport the kinematic body. */
  warpApi?: React.MutableRefObject<
    ((x: number, y: number, z: number) => void) | null
  >;
}

const MMOPlayer: React.FC<MMOPlayerProps> = ({
  aiming,
  onLook,
  pitchRef,
  onUpdate,
  flashApi,
  fireApi,
  staminaRef,
  speedOutRef,
  tint = '#d4d5d8',
  accent = '#c03a30',
  accent2 = '#2b2f36',
  skinTone = '#e0b48c',
  gear = 'none',
  archetype,
  bodyScale = 1,
  parts,
  hiddenRef,
  drivingRef,
  externalPosRef,
  deadRef,
  lookApi,
  warpApi,
}) => {
  const { gl } = useThree();
  const { world } = useRapier();
  const bodyRef = useRef<RapierRigidBody>(null);
  const controllerRef = useRef<ReturnType<
    typeof world.createCharacterController
  > | null>(null);
  const visualRef = useRef<THREE.Group>(null);
  const flash = useRef(0);
  const fire = useRef(0);
  const speedRef = useRef(0);

  // Per-frame mutable physics state — refs, not React state, so the hot
  // loop never re-renders. Rapier's kinematic controller owns collision;
  // we own acceleration, braking and gravity.
  const velocity = useRef(new THREE.Vector3(0, 0, 0));
  const grounded = useRef(true);
  /** Previous grounded for landing SFX edge-detect. */
  const wasGrounded = useRef(true);
  const desired = useRef(new THREE.Vector3());
  const outPos = useRef(new THREE.Vector3(0, PLAYER_CAPSULE.centerY, 0));
  const inputRef = useRef(new THREE.Vector3());
  const upAxis = useRef(new THREE.Vector3(0, 1, 0));

  const energy = useRef(100);
  const queuedJump = useRef(false);
  const queuedJumpAt = useRef(0);
  const lastGroundedAt = useRef(0);
  const padHeld = useRef(false);
  const dodgeTimer = useRef(0);
  const dodgeCd = useRef(0);
  const prevDodge = useRef(false);
  const dodgeDir = useRef(new THREE.Vector3());
  /** Active dodge/slide length so fade uses the real duration, not always dodge. */
  const dodgeLen = useRef(PLAYER_MOTION.dodgeDuration);
  const crouchRef = useRef(0);
  const dodgeRef = useRef(0);
  const airRef = useRef(0);
  const sensRef = useRef(readMouseSensitivity());
  useEffect(() => {
    const press = (e: KeyboardEvent) => {
      if (
        e.code !== 'Space' ||
        e.repeat ||
        inputGate.blocked ||
        drivingRef?.current ||
        deadRef?.current ||
        (e.target instanceof HTMLElement &&
          e.target.closest('input,textarea,button,[contenteditable]'))
      )
        return;
      e.preventDefault();
      queuedJump.current = true;
      queuedJumpAt.current = performance.now() / 1000;
    };
    window.addEventListener('keydown', press);
    return () => window.removeEventListener('keydown', press);
  }, [drivingRef, deadRef]);

  const [, get] = useKeyboardControls();

  // One character controller per mounted player; configured for street
  // furniture (autostep), slopes and downhill ground snapping.
  useEffect(() => {
    const ctrl = world.createCharacterController(CHARACTER_CONTROLLER.offset);
    ctrl.setApplyImpulsesToDynamicBodies(false);
    ctrl.enableAutostep(
      CHARACTER_CONTROLLER.autostepMaxHeight,
      CHARACTER_CONTROLLER.autostepMinWidth,
      true
    );
    ctrl.enableSnapToGround(CHARACTER_CONTROLLER.snapToGroundDistance);
    ctrl.setMaxSlopeClimbAngle(CHARACTER_CONTROLLER.maxSlopeClimbAngle);
    controllerRef.current = ctrl;
    return () => {
      controllerRef.current = null;
      world.removeCharacterController(ctrl);
    };
  }, [world]);

  React.useEffect(() => {
    if (!flashApi) return;
    flashApi.current = () => {
      flash.current = 1;
    };
    return () => {
      flashApi.current = null;
    };
  }, [flashApi]);

  React.useEffect(() => {
    if (!fireApi) return;
    fireApi.current = () => {
      fire.current = 1;
    };
    return () => {
      fireApi.current = null;
    };
  }, [fireApi]);

  const mouseX = useRef(0);
  const mouseY = useRef(0);
  React.useEffect(() => {
    if (!lookApi) return;
    lookApi.current = {
      set: (yaw, pitch) => {
        mouseX.current = yaw;
        if (pitch != null) {
          mouseY.current = Math.max(
            LOOK_PITCH_MIN,
            Math.min(LOOK_PITCH_MAX, pitch)
          );
        }
      },
      get: () => ({ yaw: mouseX.current, pitch: mouseY.current }),
    };
    return () => {
      lookApi.current = null;
    };
  }, [lookApi]);
  React.useEffect(() => {
    if (!warpApi) return;
    warpApi.current = (x, y, z) => {
      const body = bodyRef.current;
      if (!body) return;
      body.setTranslation({ x, y, z }, true);
      outPos.current.set(x, y, z);
      velocity.current.set(0, 0, 0);
      if (externalPosRef) externalPosRef.current.set(x, y, z);
    };
    return () => {
      warpApi.current = null;
    };
  }, [warpApi, externalPosRef]);
  React.useEffect(() => {
    const refreshSens = () => {
      sensRef.current = readMouseSensitivity();
    };
    refreshSens();
    window.addEventListener('focus', refreshSens);
    document.addEventListener('pointerlockchange', refreshSens);
    return () => {
      window.removeEventListener('focus', refreshSens);
      document.removeEventListener('pointerlockchange', refreshSens);
    };
  }, []);

  React.useEffect(
    () =>
      bindMouseLook(gl.domElement, onLook, (dx, dy) => {
        // Mild expo curve: large flicks travel farther without laggy smoothing.
        const curve = (d: number) => {
          const a = Math.abs(d);
          return Math.sign(d) * Math.pow(a, 1.1);
        };
        const scale = 0.002 * sensRef.current * (aiming.current ? 0.64 : 1);
        mouseX.current -= curve(dx) * scale;
        mouseY.current = Math.max(
          LOOK_PITCH_MIN,
          Math.min(LOOK_PITCH_MAX, mouseY.current - curve(dy) * scale)
        );
      }),
    [gl, aiming, onLook]
  );

  useFrame((_, elapsed) => {
    const delta = Math.min(elapsed, 0.25) * frameTimeScale();
    const body = bodyRef.current;
    const controller = controllerRef.current;
    if (!body || !controller) return;

    if (drivingRef?.current) {
      // Vehicle owns locomotion; hide on-foot mesh and mirror camera target.
      if (visualRef.current) {
        visualRef.current.visible = false;
      }
      speedRef.current = 0;
      return;
    }

    if (visualRef.current) visualRef.current.visible = !hiddenRef?.current;

    // Dead: freeze locomotion so the collapse plays in place. CharacterModel
    // owns the visual; respawn remounts this component via spawnKey.
    if (deadRef?.current) {
      speedRef.current = 0;
      return;
    }

    const t = body.translation();
    outPos.current.set(t.x, t.y, t.z);

    // After exiting a vehicle, snap on-foot controller to world position.
    if (externalPosRef) {
      const e = externalPosRef.current;
      if (outPos.current.distanceToSquared(e) > 6) {
        body.setTranslation({ x: e.x, y: e.y, z: e.z }, true);
        outPos.current.copy(e);
        velocity.current.set(0, 0, 0);
      }
    }

    const keys = get();
    const inputBlocked = inputGate.blocked;
    const forward = inputBlocked ? false : keys.forward;
    const backward = inputBlocked ? false : keys.backward;
    const left = inputBlocked ? false : keys.left;
    const right = inputBlocked ? false : keys.right;
    const sprint = inputBlocked ? false : keys.sprint;
    const crouch = inputBlocked ? false : keys.crouch;
    const dodge = inputBlocked ? false : keys.dodge;

    // Soft gamepad support (first connected pad).
    let padFwd = 0;
    let padRight = 0;
    let padJump = false;
    let padSprint = false;
    let lookDx = 0;
    let lookDy = 0;
    try {
      const pads = navigator.getGamepads?.() || [];
      const gp = pads[0] || pads[1];
      if (gp) {
        const dead = PLAYER_MOTION.gamepadDeadzone;
        const lx = Math.abs(gp.axes[0]) > dead ? gp.axes[0] : 0;
        const ly = Math.abs(gp.axes[1]) > dead ? gp.axes[1] : 0;
        const rx = Math.abs(gp.axes[2]) > dead ? gp.axes[2] : 0;
        const ry = Math.abs(gp.axes[3]) > dead ? gp.axes[3] : 0;
        padRight = lx;
        padFwd = -ly;
        lookDx = -rx * 2.4 * delta;
        lookDy = -ry * 1.8 * delta;
        padJump = gp.buttons[0]?.pressed || false;
        padSprint =
          gp.buttons[6]?.pressed ||
          gp.buttons[7]?.pressed ||
          gp.buttons[10]?.pressed ||
          false;
      }
    } catch {
      /* ignore */
    }
    if (inputBlocked) {
      padFwd = 0;
      padRight = 0;
      padJump = false;
      padSprint = false;
      lookDx = 0;
      lookDy = 0;
    }

    if (lookDx || lookDy) {
      mouseX.current += lookDx;
      mouseY.current = Math.max(
        LOOK_PITCH_MIN,
        Math.min(LOOK_PITCH_MAX, mouseY.current + lookDy)
      );
    }

    pitchRef.current = mouseY.current;
    const stamina = energy.current;
    const moveSpeed = crouch
      ? PLAYER_MOTION.crouchSpeed
      : runSpeed(sprint || padSprint, stamina);
    const sliding =
      dodgeTimer.current > 0 &&
      dodgeLen.current > PLAYER_MOTION.dodgeDuration + 1e-6;
    crouchRef.current = crouch || sliding ? 1 : 0;
    dodgeRef.current = dodgeTimer.current > 0 ? 1 : 0;
    airRef.current = grounded.current ? 0 : 1;
    const jumpForce = PLAYER_MOTION.jumpForce;
    const gravity = PLAYER_MOTION.gravity;

    const inputVector = inputRef.current.set(0, 0, 0);

    if (forward) inputVector.z -= 1;
    if (backward) inputVector.z += 1;
    if (left) inputVector.x -= 1;
    if (right) inputVector.x += 1;
    inputVector.x += padRight;
    inputVector.z -= padFwd;

    if (inputVector.length() > 0) {
      inputVector.normalize();
      inputVector.applyAxisAngle(upAxis.current, mouseX.current);
    }

    const newVelocity = velocity.current;

    // Combat dodge: short dash along input if moving, else look yaw.
    const dodgeNow = dodge && !prevDodge.current;
    prevDodge.current = dodge;
    if (dodgeNow && dodgeCd.current <= 0 && grounded.current) {
      dodgeLen.current =
        sprint || padSprint
          ? PLAYER_MOTION.slideDuration
          : PLAYER_MOTION.dodgeDuration;
      dodgeTimer.current = dodgeLen.current;
      dodgeCd.current = PLAYER_MOTION.dodgeCooldown;
      if (inputVector.lengthSq() > 1e-6) {
        dodgeDir.current.copy(inputVector);
      } else {
        dodgeDir.current.set(
          -Math.sin(mouseX.current),
          0,
          -Math.cos(mouseX.current)
        );
      }
      gameAudio.play('jump', 0.18);
    }
    dodgeCd.current = Math.max(0, dodgeCd.current - delta);
    if (dodgeTimer.current > 0) {
      dodgeTimer.current = Math.max(0, dodgeTimer.current - delta);
      const fade = dodgeTimer.current / Math.max(1e-4, dodgeLen.current);
      newVelocity.x = dodgeDir.current.x * PLAYER_MOTION.dodgeSpeed * fade;
      newVelocity.z = dodgeDir.current.z * PLAYER_MOTION.dodgeSpeed * fade;
    } else {
      newVelocity.x = approachSpeed(
        newVelocity.x,
        inputVector.x * moveSpeed,
        delta
      );
      newVelocity.z = approachSpeed(
        newVelocity.z,
        inputVector.z * moveSpeed,
        delta
      );
    }

    let nextStamina = stamina;

    const moving =
      forward ||
      backward ||
      left ||
      right ||
      Math.abs(padFwd) > 0.05 ||
      Math.abs(padRight) > 0.05;
    if ((sprint || padSprint) && moving) {
      const drainMod =
        stamina > 0 ? useGameStore.getState().getModifiers().staminaDrain : 1;
      nextStamina = Math.max(
        0,
        stamina - PLAYER_MOTION.staminaDrainPerSecond * drainMod * delta
      );
    } else {
      nextStamina = Math.min(
        100,
        stamina + PLAYER_MOTION.staminaRecoverPerSecond * delta
      );
    }
    energy.current = nextStamina;
    if (staminaRef) staminaRef.current = nextStamina;

    const jumpNow = performance.now() / 1000;
    if (grounded.current) lastGroundedAt.current = jumpNow;
    const airTime = grounded.current ? 0 : jumpNow - lastGroundedAt.current;
    const bufferAge = queuedJump.current
      ? jumpNow - queuedJumpAt.current
      : Infinity;
    const jump =
      canJump(queuedJump.current, bufferAge, grounded.current, airTime) ||
      (padJump &&
        !padHeld.current &&
        (grounded.current || airTime <= COYOTE_TIME));
    queuedJump.current = false;
    padHeld.current = padJump;
    if (jump) {
      newVelocity.y = jumpForce;
      grounded.current = false;
      gameAudio.play('jump', 0.22);
    } else if (grounded.current) {
      // Small downward bias keeps the controller pressed to the ground so
      // snap-to-ground / autostep engage on step descent instead of
      // micro-hops (grounded frames zero to -1, not 0 — see below).
      newVelocity.y = PLAYER_MOTION.groundedBias;
    }
    const vertical =
      newVelocity.y + (grounded.current ? 0 : (gravity * delta) / 2);
    if (!grounded.current) newVelocity.y += gravity * delta;

    // Ask Rapier's kinematic controller how far the capsule can actually
    // move: it slides along walls, climbs steps, respects slopes and snaps
    // to the ground, using the fixed cuboids from StaticWorldColliders.
    if (body.numColliders() === 0) return;
    desired.current
      .set(newVelocity.x, vertical, newVelocity.z)
      .multiplyScalar(delta);
    controller.computeColliderMovement(body.collider(0), desired.current);
    const move = controller.computedMovement();
    const nowGrounded = controller.computedGrounded();
    if (nowGrounded && !wasGrounded.current) {
      gameAudio.play('landing', 0.22);
    }
    wasGrounded.current = nowGrounded;
    grounded.current = nowGrounded;
    // Reset to the bias value (not 0) while grounded so the branch above
    // keeps pressing down next frame; airborne keeps accumulating gravity.
    if (grounded.current && newVelocity.y < 0) {
      newVelocity.y = PLAYER_MOTION.groundedBias;
    }

    const newPosition = outPos.current;
    newPosition.x += move.x;
    newPosition.y += move.y;
    newPosition.z += move.z;

    const worldRadius = 100;
    const distFromCenterSq =
      newPosition.x * newPosition.x + newPosition.z * newPosition.z;
    if (distFromCenterSq > worldRadius * worldRadius) {
      // Memory Convention: Prefer vector scaling over trigonometric functions
      const dist = Math.sqrt(distFromCenterSq);
      newPosition.x = (newPosition.x / dist) * worldRadius;
      newPosition.z = (newPosition.z / dist) * worldRadius;
      newVelocity.x = 0;
      newVelocity.z = 0;
    }

    body.setNextKinematicTranslation({
      x: newPosition.x,
      y: newPosition.y,
      z: newPosition.z,
    });

    // The RigidBody applies the translation after the physics step; keep the
    // facing on the visual group so the capsule itself never rotates.
    if (visualRef.current) {
      visualRef.current.rotation.y = mouseX.current;
    }

    // Feed the animation blender the horizontal ground speed.
    speedRef.current = Math.sqrt(
      newVelocity.x * newVelocity.x + newVelocity.z * newVelocity.z
    );
    if (speedOutRef) speedOutRef.current = speedRef.current;

    // Procedural footsteps — free Web Audio, rate-limited inside gameAudio.
    if (grounded.current) gameAudio.footstep(speedRef.current);

    onUpdate(newPosition, mouseX.current);
  });

  return (
    <RigidBody
      ref={bodyRef}
      type="kinematicPosition"
      colliders={false}
      enabledRotations={[false, false, false]}
      // Spawn with the controller's offset of ground clearance so the
      // capsule doesn't start in exact contact and pop up on frame one.
      position={[0, PLAYER_CAPSULE.centerY + CHARACTER_CONTROLLER.offset, 0]}
    >
      <CapsuleCollider
        args={[PLAYER_CAPSULE.halfHeight, PLAYER_CAPSULE.radius]}
      />
      <group ref={visualRef}>
        {/* Rigged animated character; feet sit 1 unit below the physics
            center (capsule bottom = body center - 1, same convention as the
            old manual loop). Soldier natively faces -Z (three.js forward),
            matching the controller's forward vector — no flip needed. */}
        <group position={[0, -1, 0]}>
          <CharacterModel
            speedRef={speedRef}
            flashRef={flash}
            aiming={aiming}
            fireRef={fire}
            tint={tint}
            accent={accent}
            accent2={accent2}
            skinTone={skinTone}
            gear={gear}
            archetype={archetype}
            bodyScale={bodyScale}
            parts={parts}
            deadRef={deadRef}
            crouchRef={crouchRef}
            dodgeRef={dodgeRef}
            airRef={airRef}
          />
        </group>

        <pointLight
          position={[0, 1, 0]}
          intensity={0.4}
          distance={5}
          color="#c03a30"
        />
      </group>
    </RigidBody>
  );
};

export default MMOPlayer;
