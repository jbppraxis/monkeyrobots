export interface PlayerMotion {
  jumpHeight: number;
  jumpVelocity: number;
  jumpHeld: boolean;
  crouching: boolean;
}

export interface MotionInput {
  up: boolean;
  down: boolean;
}

export function newPlayerMotion(): PlayerMotion {
  return { jumpHeight: 0, jumpVelocity: 0, jumpHeld: false, crouching: false };
}

export function advancePlayerMotion(motion: PlayerMotion, input: MotionInput, deltaSeconds: number): PlayerMotion {
  const canJump = input.up && !motion.jumpHeld && motion.jumpHeight === 0 && !input.down;
  let jumpHeight = motion.jumpHeight;
  let jumpVelocity = canJump ? 430 : motion.jumpVelocity;

  if (jumpVelocity > 0 || jumpHeight > 0) {
    jumpHeight += jumpVelocity * deltaSeconds;
    jumpVelocity -= 1050 * deltaSeconds;
    if (jumpHeight <= 0) {
      jumpHeight = 0;
      jumpVelocity = 0;
    }
  }

  return {
    jumpHeight,
    jumpVelocity,
    jumpHeld: input.up,
    crouching: input.down && jumpHeight === 0,
  };
}
