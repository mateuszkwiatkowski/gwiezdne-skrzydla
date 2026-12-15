import type { Adventure } from './Adventure';

/** Sounds for every dragon's actions (Węgielek in full, the little ones softer and higher). */
export function wireDragonSounds(a: Adventure): void {
  const { dragon, family, audio } = a.d;
  dragon.onEvent = (e) => {
    if (e === 'chomp') audio.chomp();
    else if (e === 'happy') audio.happy();
    else if (e === 'purr') audio.purr(2.2);
    else if (e === 'flap') audio.flap(a.mode === 'fly' ? 0.6 + a.flight.flap * 0.6 : 1);
    else if (e === 'curious') audio.curious();
    else if (e === 'startle') audio.startle();
    else if (e === 'sneeze') audio.islands?.sneeze(1);
    else if (e === 'yawn') audio.islands?.yawn(1);
  };
  for (const kid of family.all) {
    kid.onEvent = (e) => {
      // Only when the girl is close enough to hear.
      if (kid.position.distanceTo(a.d.camera.position) > 40) return;
      if (e === 'chomp') audio.chomp();
      else if (e === 'happy' && Math.random() < 0.5) audio.islands?.chirp(kid.size);
      else if (e === 'purr') audio.purr(1.2);
      else if (e === 'sneeze') audio.islands?.sneeze(kid.size);
      else if (e === 'yawn') audio.islands?.yawn(kid.size);
    };
  }
}
