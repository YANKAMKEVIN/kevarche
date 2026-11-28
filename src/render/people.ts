import type { StaffRole } from '../core/constants';
import { softShadow } from './paint';

const SHIRTS = ['#e0583c', '#3c8fd0', '#f2c94c', '#8a4a7a', '#4f9a6a', '#f2a0b0', '#ffffff', '#6a5acd', '#e88a3c', '#2a8a8a'];
const PANTS = ['#3a4a6a', '#5a4030', '#2a2a2a', '#7a6a50', '#4a5a3a'];
const SKIN = ['#f0c8a0', '#d8a47a', '#a8724a', '#7a4a2e', '#e8b890'];
const HAIR = ['#2a1a10', '#6a4020', '#d8b060', '#1a1a1a', '#a04a20', '#8a8a8a'];
const STAFF_COL: Record<StaffRole, string> = { soigneur: '#5a7a3a', veterinaire: '#f4f4f4', entretien: '#e88a3c', guide: '#3c8fd0', chercheur: '#e8e0d0' };

/** Petit personnage (visiteur ou membre du personnel), origine au sol. */
export function drawPerson(g: CanvasRenderingContext2D, look: number, phase: number, role?: StaffRole, child = false): void {
  const s = child ? 0.7 : 1;
  g.save();
  g.scale(s, s);
  softShadow(g, 0, 0, 5, 2, 0.3);
  const step = Math.sin(phase * Math.PI * 2) * 1.6;
  const pants = role ? (role === 'soigneur' ? '#4a5a2a' : '#3a3a4a') : (PANTS[look % PANTS.length] as string);
  g.strokeStyle = pants;
  g.lineWidth = 1.8;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(-0.9, -6);
  g.lineTo(-0.9 + step, 0);
  g.moveTo(0.9, -6);
  g.lineTo(0.9 - step, 0);
  g.stroke();
  g.fillStyle = role ? STAFF_COL[role] : (SHIRTS[(look >> 2) % SHIRTS.length] as string);
  g.beginPath();
  g.roundRect(-2.8, -12.5, 5.6, 7.5, 2.2);
  g.fill();
  g.strokeStyle = 'rgba(0,0,0,0.15)';
  g.lineWidth = 0.6;
  g.stroke();
  g.fillStyle = SKIN[(look >> 4) % SKIN.length] as string;
  g.beginPath();
  g.arc(0, -15, 2.5, 0, 7);
  g.fill();
  g.fillStyle = HAIR[(look >> 6) % HAIR.length] as string;
  g.beginPath();
  g.arc(0, -15.8, 2.6, Math.PI, Math.PI * 2);
  g.fill();
  if (role === 'soigneur' || role === 'guide') {
    g.fillStyle = role === 'soigneur' ? '#c8b070' : '#2a5a8a';
    g.beginPath();
    g.ellipse(0, -17, 3.6, 1.1, 0, 0, 7);
    g.fill();
    g.fillRect(-2, -19.5, 4, 2.6);
  }
  if (role === 'soigneur') {
    g.fillStyle = '#8a6240';
    g.fillRect(2.6, -9, 3, 3);
  }
  if (role === 'entretien') {
    g.strokeStyle = '#6b4a2e';
    g.lineWidth = 0.9;
    g.beginPath();
    g.moveTo(3, -12);
    g.lineTo(5, 0);
    g.stroke();
  }
  if (!role && look % 7 === 0) {
    // Ballon d'enfant.
    g.strokeStyle = 'rgba(60,40,30,0.6)';
    g.lineWidth = 0.5;
    g.beginPath();
    g.moveTo(2.5, -10);
    g.lineTo(4, -24);
    g.stroke();
    g.fillStyle = SHIRTS[(look + 3) % SHIRTS.length] as string;
    g.beginPath();
    g.ellipse(4, -27, 3, 3.6, 0, 0, 7);
    g.fill();
  }
  g.restore();
}
