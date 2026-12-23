const Vehicles = (() => {
  const COLORS = [
    { id: 'rot', name: 'Rot', hex: '#d93829', accent: '#fff4d6' },
    { id: 'blau', name: 'Blau', hex: '#2563eb', accent: '#dbeafe' },
    { id: 'gruen', name: 'Grün', hex: '#16a34a', accent: '#dcfce7' },
    { id: 'gelb', name: 'Gelb', hex: '#eab308', accent: '#fef9c3' },
    { id: 'lila', name: 'Lila', hex: '#7c3aed', accent: '#ede9fe' },
    { id: 'schwarz', name: 'Schwarz', hex: '#1f2937', accent: '#f3f4f6' },
    { id: 'tuerkis', name: 'Türkis', hex: '#0d9488', accent: '#ccfbf1' },
    { id: 'rosa', name: 'Rosa', hex: '#f472b6', accent: '#fce7f3' },
    { id: 'pink', name: 'Pink', hex: '#db2777', accent: '#fbcfe8' },
    { id: 'orange', name: 'Orange', hex: '#ea580c', accent: '#ffedd5' }
  ];

  const TYPES = [
    {
      id: 'classic',
      name: 'Klassiker',
      desc: 'Ausgewogen & wendig',
      accel: 0.42,
      maxSpeed: 9.2,
      turnRate: 0.064,
      grip: 0.86
    },
    {
      id: 'formula',
      name: 'Formel-Flitzer',
      desc: 'Schnell, straffer Grip',
      accel: 0.47,
      maxSpeed: 10.1,
      turnRate: 0.068,
      grip: 0.82
    },
    {
      id: 'muscle',
      name: 'Drift-Muscle',
      desc: 'Viel Dampf, weiter Drift',
      accel: 0.45,
      maxSpeed: 9.7,
      turnRate: 0.061,
      grip: 0.90
    },
    {
      id: 'buggy',
      name: 'Tisch-Buggy',
      desc: 'Stark im Gelände & Sprung',
      accel: 0.40,
      maxSpeed: 8.8,
      turnRate: 0.070,
      grip: 0.84,
      offTrackBonus: true
    }
  ];

  function getColor(id) {
    return COLORS.find((c) => c.id === id) || COLORS[0];
  }

  function getType(id) {
    return TYPES.find((t) => t.id === id) || TYPES[0];
  }

  function draw(ctx, x, y, angle, typeId, colorObj, options = {}) {
    const { isGhost = false, z = 0, fallScale = 1 } = options;
    ctx.save();
    ctx.translate(x, y);

    if (fallScale < 1) {
      ctx.scale(fallScale, fallScale);
      ctx.globalAlpha = Math.max(0, fallScale);
    }

    // Schatten (wandert bei Sprüngen leicht weg)
    if (!isGhost) {
      ctx.save();
      ctx.translate(3 + z * 0.45, 5 + z * 0.55);
      ctx.rotate(angle);
      ctx.fillStyle = `rgba(0,0,0,${Math.max(0.12, 0.30 - z * 0.004)})`;
      ctx.beginPath();
      ctx.roundRect(-22, -12, 44, 24, 7);
      ctx.fill();
      ctx.restore();
    }

    // Sprung-Höhe visuell durch leichtes Skalieren & Anheben
    const liftScale = 1 + z * 0.011;
    ctx.translate(0, -z * 0.65);
    ctx.scale(liftScale, liftScale);
    ctx.rotate(angle);

    if (isGhost) {
      ctx.globalAlpha = 0.52;
      ctx.fillStyle = '#38d2ff';
      ctx.strokeStyle = '#d9f7ff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-22, -12, 44, 24, 7);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      return;
    }

    const bodyColor = colorObj ? colorObj.hex : '#d93829';
    const accentColor = colorObj ? colorObj.accent : '#fff4d6';

    if (typeId === 'formula') {
      // Offene Reifen
      ctx.fillStyle = '#1a1a1a';
      ctx.fillRect(-19, -17, 12, 7);
      ctx.fillRect(-19, 10, 12, 7);
      ctx.fillRect(10, -15, 11, 5);
      ctx.fillRect(10, 10, 11, 5);
      // Heckspoiler
      ctx.fillStyle = accentColor;
      ctx.fillRect(-24, -14, 6, 28);
      // Spitz zulaufendes Chassis
      ctx.fillStyle = bodyColor;
      ctx.beginPath();
      ctx.moveTo(-20, -9);
      ctx.lineTo(10, -6);
      ctx.lineTo(25, -2.5);
      ctx.lineTo(25, 2.5);
      ctx.lineTo(10, 6);
      ctx.lineTo(-20, 9);
      ctx.closePath();
      ctx.fill();
      // Frontflügel
      ctx.fillStyle = accentColor;
      ctx.fillRect(19, -12, 4, 24);
      // Cockpit + Helm
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.ellipse(-2, 0, 7, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(-1, 0, 3.6, 0, Math.PI * 2);
      ctx.fill();
    } else if (typeId === 'buggy') {
      // Dicke Offroad-Reifen
      ctx.fillStyle = '#1c1917';
      ctx.fillRect(-18, -17, 13, 7);
      ctx.fillRect(-18, 10, 13, 7);
      ctx.fillRect(6, -16, 12, 6);
      ctx.fillRect(6, 10, 12, 6);
      // Robustes Chassis
      ctx.fillStyle = bodyColor;
      ctx.beginPath();
      ctx.roundRect(-20, -12, 40, 24, 6);
      ctx.fill();
      // Überrollkäfig
      ctx.strokeStyle = accentColor;
      ctx.lineWidth = 2.5;
      ctx.strokeRect(-10, -9, 18, 18);
      ctx.beginPath();
      ctx.moveTo(-10, -9); ctx.lineTo(8, 9);
      ctx.moveTo(8, -9); ctx.lineTo(-10, 9);
      ctx.stroke();
      // Scheinwerfer-Bar
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(16, -8, 3, 16);
    } else if (typeId === 'muscle') {
      // Breite Reifen
      ctx.fillStyle = '#1a1a1a';
      ctx.fillRect(-17, -15, 12, 6);
      ctx.fillRect(-17, 9, 12, 6);
      ctx.fillRect(6, -15, 11, 5);
      ctx.fillRect(6, 10, 11, 5);
      // Kantige Karosserie
      ctx.fillStyle = bodyColor;
      ctx.beginPath();
      ctx.roundRect(-24, -13, 48, 26, 5);
      ctx.fill();
      // Doppel-Rennstreifen
      ctx.fillStyle = accentColor;
      ctx.fillRect(-24, -5.5, 48, 3.5);
      ctx.fillRect(-24, 2, 48, 3.5);
      // Cockpit
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.roundRect(-11, -10, 20, 20, 3);
      ctx.fill();
      ctx.fillStyle = bodyColor;
      ctx.fillRect(-7, -7, 11, 14);
      // Motorhutze
      ctx.fillStyle = '#111827';
      ctx.fillRect(12, -5, 6, 10);
      // Scheinwerfer
      ctx.fillStyle = '#fff6b3';
      ctx.fillRect(21, -10, 3, 5);
      ctx.fillRect(21, 5, 3, 5);
    } else {
      // Classic Micro-Machine
      ctx.fillStyle = '#222';
      ctx.fillRect(-16, -15, 11, 5);
      ctx.fillRect(-16, 10, 11, 5);
      ctx.fillRect(6, -15, 11, 5);
      ctx.fillRect(6, 10, 11, 5);
      ctx.fillStyle = bodyColor;
      ctx.beginPath();
      ctx.roundRect(-22, -12, 44, 24, 7);
      ctx.fill();
      ctx.fillStyle = accentColor;
      ctx.fillRect(-22, -2.5, 44, 5);
      ctx.fillStyle = '#2c3e50';
      ctx.beginPath();
      ctx.roundRect(-8, -9, 18, 18, 4);
      ctx.fill();
      ctx.fillStyle = bodyColor;
      ctx.beginPath();
      ctx.roundRect(-5, -6, 11, 12, 3);
      ctx.fill();
      ctx.fillStyle = '#fff6b3';
      ctx.fillRect(19, -9, 3, 5);
      ctx.fillRect(19, 4, 3, 5);
    }

    ctx.restore();
  }

  return { COLORS, TYPES, getColor, getType, draw };
})();
