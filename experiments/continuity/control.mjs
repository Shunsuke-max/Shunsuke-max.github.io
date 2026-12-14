// Execute the unmodified production module once as the survey control.
// Rendering under Skia, not a screenshot of a particular browser.
import { createCanvas } from '@napi-rs/canvas';
import { writeFileSync, mkdirSync } from 'node:fs';
import { weave } from '../../assets/js/pleat.mjs';

mkdirSync('build/survey', {recursive:true});
const canvas=createCanvas(1680,1440);
const g=canvas.getContext('2d');
g.fillStyle='#f9faf6';
g.fillRect(0,0,1680,1440);
const plate=createCanvas(1680,Math.round(1680*.77));
weave(plate,-.23,36);
g.drawImage(plate,0,Math.round((1440-plate.height)/2));
writeFileSync('build/survey/00.jpg',canvas.toBuffer('image/jpeg',96));
