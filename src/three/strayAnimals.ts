import * as THREE from 'three';
import { nepaliAudio } from '../audio/nepaliAudio';
import {
  createStrayCat,
  createStreetDog,
  type CatRig,
  type DogRig,
} from './models';

export interface StrayCustomerSnapshot {
  instanceId: string;
  x: number;
  z: number;
  phase: 'walking_in' | 'ordering' | 'paying' | 'walking_out';
}

export interface StrayAnimalsUpdateResult {
  dogInteractingCustomerId: string | null;
  catInteractingCustomerId: string | null;
  dogBubbleActive: boolean;
  dogBubbleKind: 'paw' | 'heart';
  catBubbleActive: boolean;
  catBubbleKind: 'cat' | 'heart';
}

export interface StrayAnimalsHandle {
  group: THREE.Group;
  dogGroup: THREE.Group;
  catGroup: THREE.Group;
  dogAnchor: THREE.Object3D;
  catAnchor: THREE.Object3D;
  triggerDogInteraction: (fromUserClick?: boolean, playSound?: boolean) => void;
  triggerCatInteraction: (fromUserClick?: boolean, playSound?: boolean) => void;
  update: (
    elapsed: number,
    dt: number,
    rainIntensity: number,
    isCooking: boolean,
    customers: StrayCustomerSnapshot[]
  ) => StrayAnimalsUpdateResult;
  dispose: () => void;
}

type DogMode = 'roaming' | 'sitting' | 'visiting_customer' | 'begging_player' | 'sheltering';
type CatMode = 'prowling' | 'napping' | 'visiting_customer' | 'watching_stove' | 'sheltering';

export function createStrayAnimalsSystem(isSoftwareGl = false): StrayAnimalsHandle {
  const group = new THREE.Group();

  // 1. Friendly Kathmandu Shopfront Stray Dog ("Khaire")
  const dogRig: DogRig = createStreetDog();
  dogRig.group.scale.setScalar(1.12);
  dogRig.group.position.set(-2.35, 0, -0.78);

  // Add subtle touch hitbox on dog & cat for effortless tapping
  const hitMat = new THREE.MeshBasicMaterial({
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const dogHitbox = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.52, 0.42), hitMat);
  dogHitbox.position.set(0.02, 0.24, 0);
  dogRig.group.add(dogHitbox);
  group.add(dogRig.group);

  // 2. Subtle Alley / Courtyard Stray Cat ("Biralo")
  const catRig: CatRig = createStrayCat();
  catRig.group.scale.setScalar(1.12);
  catRig.group.position.set(2.55, 0, -0.32);

  const catHitbox = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.4, 0.34), hitMat);
  catHitbox.position.set(0.02, 0.18, 0);
  catRig.group.add(catHitbox);
  group.add(catRig.group);

  if (!isSoftwareGl) {
    [dogRig.group, catRig.group].forEach((animalGroup) => {
      animalGroup.traverse((child) => {
        if (child instanceof THREE.Mesh && child.material !== hitMat) {
          child.castShadow = true;
          child.receiveShadow = true;
        }
      });
    });
  }

  const dogState = {
    x: -2.35,
    z: -0.78,
    targetX: -1.65,
    targetZ: -0.82,
    mode: 'roaming' as DogMode,
    stateTimer: 4.5,
    sitProgress: 0,
    walkPhase: 0,
    bubbleTimer: 0,
    bubbleKind: 'paw' as 'paw' | 'heart',
    targetCustomerId: null as string | null,
    nextInteractCooldown: 7.5,
    nextSoundIn: 14.0,
  };

  const catState = {
    x: 2.55,
    z: -0.32,
    targetX: 3.15,
    targetZ: -0.45,
    mode: 'prowling' as CatMode,
    stateTimer: 5.2,
    sitProgress: 0,
    walkPhase: 0,
    bubbleTimer: 0,
    bubbleKind: 'cat' as 'cat' | 'heart',
    targetCustomerId: null as string | null,
    nextInteractCooldown: 10.5,
    nextSoundIn: 17.0,
  };

  const triggerDogInteraction = (fromUserClick = true, playSound = true) => {
    dogState.bubbleTimer = 1.5;
    dogState.bubbleKind = fromUserClick ? 'heart' : 'paw';
    if (fromUserClick) {
      // Dog perks up & turns slightly toward shopkeeper if idle
      if (dogState.mode === 'roaming') {
        dogState.mode = 'begging_player';
        dogState.targetX = THREE.MathUtils.clamp(dogState.x, -2.2, 2.2);
        dogState.targetZ = -0.48;
        dogState.stateTimer = 4.2;
      }
      if (playSound) nepaliAudio.playDogBark(true);
    } else if (playSound) {
      nepaliAudio.playDogBark(false);
    }
  };

  const triggerCatInteraction = (fromUserClick = true, playSound = true) => {
    catState.bubbleTimer = 1.5;
    catState.bubbleKind = fromUserClick ? 'heart' : 'cat';
    if (fromUserClick) {
      if (catState.mode === 'napping') {
        catState.mode = 'watching_stove';
        catState.stateTimer = 4.5;
      }
      if (playSound) nepaliAudio.playCatMeow(true);
    } else if (playSound) {
      nepaliAudio.playCatMeow(false);
    }
  };

  const update = (
    elapsed: number,
    dt: number,
    rainIntensity: number,
    isCooking: boolean,
    customers: StrayCustomerSnapshot[]
  ): StrayAnimalsUpdateResult => {
    const standingCustomers = customers.filter(
      (c) => c.phase === 'ordering' || c.phase === 'paying'
    );
    const isRaining = rainIntensity > 0.35;

    // ------------------------------------------------------------------------
    // UPDATE STRAY DOG ("KHAIRE")
    // ------------------------------------------------------------------------
    dogState.stateTimer -= dt;
    dogState.nextInteractCooldown -= dt;
    dogState.nextSoundIn -= dt;
    if (dogState.bubbleTimer > 0) {
      dogState.bubbleTimer = Math.max(0, dogState.bubbleTimer - dt);
    }

    if (isRaining && dogState.mode !== 'sheltering') {
      dogState.mode = 'sheltering';
      dogState.targetX = -2.22;
      dogState.targetZ = -0.18;
      dogState.targetCustomerId = null;
      dogState.stateTimer = 6.0;
    } else if (!isRaining && dogState.mode === 'sheltering' && dogState.stateTimer <= 0) {
      dogState.mode = 'roaming';
      dogState.targetX = -1.8 + Math.random() * 1.4;
      dogState.targetZ = -0.86;
      dogState.stateTimer = 5.0;
    }

    // Track visited customer smoothly if still at counter
    if (dogState.mode === 'visiting_customer' && dogState.targetCustomerId) {
      const cust = standingCustomers.find(
        (c) => c.instanceId === dogState.targetCustomerId
      );
      if (!cust) {
        dogState.mode = 'roaming';
        dogState.targetCustomerId = null;
        dogState.stateTimer = 4.0;
      } else {
        dogState.targetX = cust.x + (cust.x >= 0 ? -0.42 : 0.42);
        dogState.targetZ = -0.46;
      }
    }

    const dogDx = dogState.targetX - dogState.x;
    const dogDz = dogState.targetZ - dogState.z;
    const dogDist = Math.hypot(dogDx, dogDz);
    const dogMoving = dogDist > 0.08;

    let dogDesiredRotY = dogRig.group.rotation.y;
    if (dogMoving) {
      dogState.sitProgress = THREE.MathUtils.damp(dogState.sitProgress, 0, 6.5, dt);
      const step = Math.min(dogDist, 0.72 * dt * (1 - dogState.sitProgress * 0.7));
      dogState.x += (dogDx / dogDist) * step;
      dogState.z += (dogDz / dogDist) * step;
      dogState.walkPhase += dt * 10.5;
      // Local +X is dog forward -> rotation.y = atan2(-dz, dx)
      dogDesiredRotY = Math.atan2(-dogDz, dogDx);
    } else {
      dogState.sitProgress = THREE.MathUtils.damp(dogState.sitProgress, 1, 5.2, dt);
      if (dogState.mode === 'visiting_customer' && dogState.targetCustomerId) {
        const cust = standingCustomers.find(
          (c) => c.instanceId === dogState.targetCustomerId
        );
        if (cust) {
          dogDesiredRotY = Math.atan2(-(cust.z - dogState.z), cust.x - dogState.x);
        }
      } else if (dogState.mode === 'begging_player') {
        // Face shopkeeper (+Z)
        dogDesiredRotY = -Math.PI / 2;
      } else if (dogState.mode === 'sheltering') {
        dogDesiredRotY = -Math.PI * 0.25;
      }

      if (dogState.stateTimer <= 0) {
        dogState.targetCustomerId = null;
        // Pick next subtle roadside behavior
        if (
          !isRaining &&
          standingCustomers.length > 0 &&
          dogState.nextInteractCooldown <= 0 &&
          Math.random() < 0.65
        ) {
          const picked =
            standingCustomers[Math.floor(Math.random() * standingCustomers.length)];
          dogState.mode = 'visiting_customer';
          dogState.targetCustomerId = picked.instanceId;
          dogState.targetX = picked.x + (picked.x >= 0 ? -0.42 : 0.42);
          dogState.targetZ = -0.46;
          dogState.stateTimer = 5.5 + Math.random() * 2.5;
          dogState.nextInteractCooldown = 14 + Math.random() * 6;
          if (dogState.nextSoundIn <= 0) {
            dogState.bubbleTimer = 1.1;
            dogState.bubbleKind = 'paw';
            nepaliAudio.playDogBark(false);
            dogState.nextSoundIn = 15 + Math.random() * 7;
          }
        } else if (!isRaining && isCooking && Math.random() < 0.45) {
          dogState.mode = 'begging_player';
          dogState.targetX = Math.random() > 0.5 ? -2.05 : 2.05;
          dogState.targetZ = -0.44;
          dogState.stateTimer = 4.5 + Math.random() * 2.0;
        } else if (!isRaining) {
          dogState.mode = 'roaming';
          dogState.targetX = (Math.random() - 0.5) * 6.8;
          dogState.targetZ = -0.78 - Math.random() * 0.34;
          dogState.stateTimer = 4.8 + Math.random() * 2.8;
        } else {
          dogState.stateTimer = 4.0;
        }
      }
    }

    const dogCurRot = dogRig.group.rotation.y;
    const dogAngleDiff = Math.atan2(
      Math.sin(dogDesiredRotY - dogCurRot),
      Math.cos(dogDesiredRotY - dogCurRot)
    );
    dogRig.group.rotation.y = dogCurRot + dogAngleDiff * Math.min(1, dt * 6.0);
    dogRig.group.position.set(dogState.x, 0, dogState.z);

    const ds = dogState.sitProgress;
    const dogTrot = Math.sin(dogState.walkPhase) * 0.46 * (1 - ds);
    const dogBob = Math.abs(Math.sin(dogState.walkPhase)) * 0.012 * (1 - ds);

    dogRig.bodyPivot.position.y = THREE.MathUtils.lerp(0.21 + dogBob, 0.175, ds);
    dogRig.bodyPivot.rotation.z = THREE.MathUtils.lerp(
      Math.sin(dogState.walkPhase * 2) * 0.025,
      0.5,
      ds
    );
    dogRig.frontLeftLeg.rotation.z = THREE.MathUtils.lerp(dogTrot, -0.54, ds);
    dogRig.frontRightLeg.rotation.z = THREE.MathUtils.lerp(-dogTrot, -0.52, ds);
    dogRig.backLeftLeg.rotation.z = THREE.MathUtils.lerp(-dogTrot, 0.82, ds);
    dogRig.backRightLeg.rotation.z = THREE.MathUtils.lerp(dogTrot, 0.82, ds);

    const dogWagSpeed =
      dogState.bubbleTimer > 0 || dogState.mode === 'visiting_customer' ? 14 : 7.5;
    dogRig.tail.rotation.y = Math.sin(elapsed * dogWagSpeed) * 0.46;
    dogRig.tail.rotation.z = THREE.MathUtils.lerp(0.08, -0.22, ds);

    const barkPulse =
      dogState.bubbleTimer > 0.7
        ? Math.abs(Math.sin((1.5 - dogState.bubbleTimer) * 14)) * 0.45
        : 0;
    dogRig.jaw.rotation.z = -barkPulse;
    dogRig.head.rotation.z =
      THREE.MathUtils.lerp(0, -0.44, ds) +
      0.16 * barkPulse +
      Math.sin(elapsed * 2.0) * 0.035;
    dogRig.head.rotation.y = Math.sin(elapsed * 1.4) * 0.14;

    // ------------------------------------------------------------------------
    // UPDATE STRAY CAT ("BIRALO")
    // ------------------------------------------------------------------------
    catState.stateTimer -= dt;
    catState.nextInteractCooldown -= dt;
    catState.nextSoundIn -= dt;
    if (catState.bubbleTimer > 0) {
      catState.bubbleTimer = Math.max(0, catState.bubbleTimer - dt);
    }

    if (isRaining && catState.mode !== 'sheltering') {
      catState.mode = 'sheltering';
      catState.targetX = 2.38;
      catState.targetZ = 0.04;
      catState.targetCustomerId = null;
      catState.stateTimer = 6.0;
    } else if (!isRaining && catState.mode === 'sheltering' && catState.stateTimer <= 0) {
      catState.mode = 'prowling';
      catState.targetX = 2.85;
      catState.targetZ = -0.35;
      catState.stateTimer = 5.0;
    }

    if (catState.mode === 'visiting_customer' && catState.targetCustomerId) {
      const cust = standingCustomers.find(
        (c) => c.instanceId === catState.targetCustomerId
      );
      if (!cust) {
        catState.mode = 'prowling';
        catState.targetCustomerId = null;
        catState.stateTimer = 4.0;
      } else {
        catState.targetX = cust.x + (cust.x >= 0 ? 0.38 : -0.38);
        catState.targetZ = -0.34;
      }
    }

    const catDx = catState.targetX - catState.x;
    const catDz = catState.targetZ - catState.z;
    const catDist = Math.hypot(catDx, catDz);
    const catMoving = catDist > 0.07;

    let catDesiredRotY = catRig.group.rotation.y;
    if (catMoving) {
      catState.sitProgress = THREE.MathUtils.damp(catState.sitProgress, 0, 7.0, dt);
      const step = Math.min(catDist, 0.56 * dt * (1 - catState.sitProgress * 0.75));
      catState.x += (catDx / catDist) * step;
      catState.z += (catDz / catDist) * step;
      catState.walkPhase += dt * 9.5;
      catDesiredRotY = Math.atan2(-catDz, catDx);
    } else {
      catState.sitProgress = THREE.MathUtils.damp(catState.sitProgress, 1, 5.5, dt);
      if (catState.mode === 'visiting_customer' && catState.targetCustomerId) {
        const cust = standingCustomers.find(
          (c) => c.instanceId === catState.targetCustomerId
        );
        if (cust) {
          catDesiredRotY = Math.atan2(-(cust.z - catState.z), cust.x - catState.x);
        }
      } else if (catState.mode === 'watching_stove') {
        // Gaze warmly toward stove / counter (-1.46, 1.08)
        catDesiredRotY = Math.atan2(-(1.08 - catState.z), -1.46 - catState.x);
      } else if (catState.mode === 'sheltering') {
        catDesiredRotY = Math.PI * 0.75;
      }

      if (catState.stateTimer <= 0) {
        catState.targetCustomerId = null;
        if (
          !isRaining &&
          standingCustomers.length > 0 &&
          catState.nextInteractCooldown <= 0 &&
          Math.random() < 0.52
        ) {
          const picked =
            standingCustomers.find((c) => c.instanceId !== dogState.targetCustomerId) ??
            standingCustomers[0];
          catState.mode = 'visiting_customer';
          catState.targetCustomerId = picked.instanceId;
          catState.targetX = picked.x + (picked.x >= 0 ? 0.38 : -0.38);
          catState.targetZ = -0.34;
          catState.stateTimer = 5.2 + Math.random() * 2.5;
          catState.nextInteractCooldown = 16 + Math.random() * 7;
          if (catState.nextSoundIn <= 0) {
            catState.bubbleTimer = 1.25;
            catState.bubbleKind = 'cat';
            nepaliAudio.playCatMeow(false);
            catState.nextSoundIn = 18 + Math.random() * 8;
          }
        } else if (!isRaining && isCooking && Math.random() < 0.45) {
          catState.mode = 'watching_stove';
          catState.targetX = -2.35;
          catState.targetZ = 0.08;
          catState.stateTimer = 5.5 + Math.random() * 2.5;
        } else if (!isRaining && Math.random() < 0.45) {
          catState.mode = 'napping';
          catState.targetX = Math.random() > 0.5 ? 2.58 : -2.62;
          catState.targetZ = -0.25 + Math.random() * 0.35;
          catState.stateTimer = 6.0 + Math.random() * 3.0;
        } else if (!isRaining) {
          catState.mode = 'prowling';
          const side = Math.random() > 0.5 ? 1 : -1;
          catState.targetX = side * (2.15 + Math.random() * 1.65);
          catState.targetZ = -0.68 + Math.random() * 0.85;
          catState.stateTimer = 4.6 + Math.random() * 2.6;
        } else {
          catState.stateTimer = 4.0;
        }
      }
    }

    const catCurRot = catRig.group.rotation.y;
    const catAngleDiff = Math.atan2(
      Math.sin(catDesiredRotY - catCurRot),
      Math.cos(catDesiredRotY - catCurRot)
    );
    catRig.group.rotation.y = catCurRot + catAngleDiff * Math.min(1, dt * 6.2);
    catRig.group.position.set(catState.x, 0, catState.z);

    const cs = catState.sitProgress;
    const catStride = Math.sin(catState.walkPhase) * 0.44 * (1 - cs);
    const catSlink = Math.abs(Math.sin(catState.walkPhase)) * 0.008 * (1 - cs);
    const napCurl = catState.mode === 'napping' ? cs : 0;

    catRig.bodyPivot.position.y = THREE.MathUtils.lerp(0.145 + catSlink, 0.115 - napCurl * 0.025, cs);
    catRig.bodyPivot.rotation.z = THREE.MathUtils.lerp(0, 0.34 - napCurl * 0.25, cs);
    catRig.frontLeftLeg.rotation.z = THREE.MathUtils.lerp(catStride, -0.46, cs);
    catRig.frontRightLeg.rotation.z = THREE.MathUtils.lerp(-catStride, -0.44, cs);
    catRig.backLeftLeg.rotation.z = THREE.MathUtils.lerp(-catStride, 0.74, cs);
    catRig.backRightLeg.rotation.z = THREE.MathUtils.lerp(catStride, 0.74, cs);

    // Graceful S-curve feline tail swish
    const tailFreq = catState.bubbleTimer > 0 ? 8.2 : 2.6;
    catRig.tail.rotation.y = Math.sin(elapsed * tailFreq) * 0.34;
    catRig.tailTip.rotation.y = Math.cos(elapsed * tailFreq * 1.25) * 0.42;
    catRig.tail.rotation.z = THREE.MathUtils.lerp(0.1, -0.15, cs);

    catRig.head.rotation.z =
      THREE.MathUtils.lerp(0, -0.3 + napCurl * 0.18, cs) +
      Math.sin(elapsed * 1.7) * 0.04;
    catRig.head.rotation.y =
      napCurl > 0.5 ? Math.sin(elapsed * 0.6) * 0.05 : Math.sin(elapsed * 1.5) * 0.18;

    return {
      dogInteractingCustomerId:
        dogState.mode === 'visiting_customer' && !dogMoving
          ? dogState.targetCustomerId
          : null,
      catInteractingCustomerId:
        catState.mode === 'visiting_customer' && !catMoving
          ? catState.targetCustomerId
          : null,
      dogBubbleActive: dogState.bubbleTimer > 0,
      dogBubbleKind: dogState.bubbleKind,
      catBubbleActive: catState.bubbleTimer > 0,
      catBubbleKind: catState.bubbleKind,
    };
  };

  const dispose = () => {
    group.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
        if (Array.isArray(obj.material)) {
          obj.material.forEach((m) => m.dispose());
        } else {
          obj.material.dispose();
        }
      }
    });
    hitMat.dispose();
  };

  return {
    group,
    dogGroup: dogRig.group,
    catGroup: catRig.group,
    dogAnchor: dogRig.anchor,
    catAnchor: catRig.anchor,
    triggerDogInteraction,
    triggerCatInteraction,
    update,
    dispose,
  };
}
