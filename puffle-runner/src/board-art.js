import * as THREE from 'three';

/**
 * Painted deck designs for the candy boards, in the spirit of the custom
 * boards in endless runners. Each design is drawn on a small canvas and used
 * as the deck's texture, so a board reads as a sweet, not just a colour.
 */
export function boardDesignTexture(design, accents = [], base = '#ffffff') {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const [a = '#ff4d94', b = '#ffffff', c = '#ffe066'] = accents;
  let seed = 7;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };

  ctx.fillStyle = base;
  ctx.fillRect(0, 0, size, size);

  switch (design) {
    case 'stripes': {
      ctx.fillStyle = a;
      for (let x = -size; x < size * 2; x += 48) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x + 22, 0);
        ctx.lineTo(x + 22 + size, size);
        ctx.lineTo(x + size, size);
        ctx.closePath();
        ctx.fill();
      }
      break;
    }
    case 'sprinkles': {
      const colors = [a, b, c, '#8fd8ff', '#8ff0a8'];
      for (let i = 0; i < 110; i++) {
        ctx.save();
        ctx.translate(rnd() * size, rnd() * size);
        ctx.rotate(rnd() * Math.PI);
        ctx.fillStyle = colors[i % colors.length];
        ctx.beginPath();
        ctx.roundRect(-7, -2.5, 14, 5, 2.5);
        ctx.fill();
        ctx.restore();
      }
      break;
    }
    case 'swirl': {
      ctx.translate(size / 2, size / 2);
      for (let arm = 0; arm < 6; arm++) {
        ctx.rotate(Math.PI / 3);
        ctx.fillStyle = arm % 2 ? a : b;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        for (let r = 0; r < 160; r += 6) {
          const t = r * 0.04;
          ctx.lineTo(Math.cos(t) * r, Math.sin(t) * r);
        }
        for (let r = 160; r >= 0; r -= 6) {
          const t = r * 0.04 + 0.5;
          ctx.lineTo(Math.cos(t) * r, Math.sin(t) * r);
        }
        ctx.closePath();
        ctx.fill();
      }
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      break;
    }
    case 'wafer': {
      ctx.strokeStyle = a;
      ctx.lineWidth = 10;
      for (let i = 0; i <= size; i += 64) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i, size);
        ctx.moveTo(0, i);
        ctx.lineTo(size, i);
        ctx.stroke();
      }
      ctx.fillStyle = b;
      for (let y = 32; y < size; y += 64) {
        for (let x = 32; x < size; x += 64) {
          ctx.beginPath();
          ctx.arc(x, y, 9, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      break;
    }
    case 'donut': {
      for (let y = 0; y < size; y += 64) {
        for (let x = 0; x < size; x += 64) {
          const cx = x + 32;
          const cy = y + 32;
          ctx.fillStyle = a;
          ctx.beginPath();
          ctx.arc(cx, cy, 26, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = base;
          ctx.beginPath();
          ctx.arc(cx, cy, 9, 0, Math.PI * 2);
          ctx.fill();
          // Sprinkles on each glaze.
          ctx.fillStyle = b;
          ctx.fillRect(cx - 14, cy - 12, 6, 2.5);
          ctx.fillStyle = c;
          ctx.fillRect(cx + 6, cy + 6, 6, 2.5);
        }
      }
      break;
    }
    case 'bubbles': {
      for (let i = 0; i < 40; i++) {
        const r = 6 + rnd() * 18;
        ctx.strokeStyle = a;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(rnd() * size, rnd() * size, r, 0, Math.PI * 2);
        ctx.stroke();
      }
      break;
    }
    case 'gummy': {
      const colors = [a, b, c, '#ff9fd6'];
      for (let i = 0; i < 26; i++) {
        ctx.fillStyle = colors[i % colors.length];
        ctx.beginPath();
        ctx.ellipse(rnd() * size, rnd() * size, 14, 10, rnd() * Math.PI, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'rainbow': {
      const bands = [a, c, '#8ff0a8', '#8fd8ff', '#b65cff'];
      bands.forEach((col, i) => {
        ctx.fillStyle = col;
        ctx.fillRect(0, i * (size / bands.length), size, size / bands.length);
      });
      break;
    }
    default:
      break;
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
