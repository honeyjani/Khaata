// illustrations.jsx — playful inline SVGs for khaata.
// Color uses currentColor where possible so they pick up var(--c*).

const Ill = {};

// Logo: a stylized coin with K
Ill.Logo = ({ size = 32 }) => (
  <svg width={size} height={size} viewBox="0 0 40 40" fill="none">
    <circle cx="20" cy="20" r="18" fill="var(--c4)" stroke="var(--ink)" strokeWidth="1.8"/>
    <circle cx="20" cy="20" r="14" fill="none" stroke="var(--ink)" strokeWidth="1.2" strokeDasharray="2 2"/>
    <path d="M14 11 L14 29 M14 21 L24 11 M14 21 L24 29" stroke="var(--ink)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/>
    <circle cx="28" cy="13" r="2" fill="var(--c1)" stroke="var(--ink)" strokeWidth="1.2"/>
  </svg>
);

// Money buddy — a coin character with face
Ill.MoneyBuddy = ({ size = 84, mood = 'happy' }) => {
  const eyeY = mood === 'worried' ? 36 : 38;
  const mouth =
    mood === 'happy'   ? <path d="M30 48 Q42 56 54 48" stroke="var(--ink)" strokeWidth="2.4" strokeLinecap="round" fill="none"/>
  : mood === 'worried' ? <path d="M30 52 Q42 46 54 52" stroke="var(--ink)" strokeWidth="2.4" strokeLinecap="round" fill="none"/>
  :                       <path d="M32 50 L52 50" stroke="var(--ink)" strokeWidth="2.4" strokeLinecap="round" fill="none"/>;
  return (
    <svg width={size} height={size} viewBox="0 0 84 84" fill="none">
      <circle cx="42" cy="42" r="36" fill="var(--c4)" stroke="var(--ink)" strokeWidth="2"/>
      <circle cx="42" cy="42" r="30" fill="none" stroke="var(--ink)" strokeWidth="1.2" strokeDasharray="3 3"/>
      <text x="42" y="28" textAnchor="middle" fontFamily="Bricolage Grotesque" fontWeight="800" fontSize="11" fill="var(--ink)">₹</text>
      <ellipse cx="32" cy={eyeY} rx="2.2" ry="2.6" fill="var(--ink)"/>
      <ellipse cx="52" cy={eyeY} rx="2.2" ry="2.6" fill="var(--ink)"/>
      {mood === 'happy' && <>
        <ellipse cx="26" cy="50" rx="3.5" ry="2" fill="var(--c1)" opacity=".6"/>
        <ellipse cx="58" cy="50" rx="3.5" ry="2" fill="var(--c1)" opacity=".6"/>
      </>}
      {mouth}
      <path d="M14 18 L18 14 M70 14 L66 18 M10 42 L6 42 M78 42 L74 42 M14 66 L18 70 M70 70 L66 66" stroke="var(--ink)" strokeWidth="1.5" strokeLinecap="round" opacity=".5"/>
    </svg>
  );
};

// Hand-drawn leafy sprig (decoration)
Ill.Sprig = ({ size = 60 }) => (
  <svg width={size} height={size} viewBox="0 0 60 60" fill="none">
    <path d="M30 56 Q30 30 30 14" stroke="var(--c2)" strokeWidth="2" strokeLinecap="round"/>
    <path d="M30 48 Q22 44 16 38" stroke="var(--c2)" strokeWidth="2" strokeLinecap="round"/>
    <path d="M30 36 Q40 32 46 24" stroke="var(--c2)" strokeWidth="2" strokeLinecap="round"/>
    <ellipse cx="13" cy="36" rx="6" ry="3.5" fill="var(--c2)" transform="rotate(-30 13 36)" stroke="var(--ink)" strokeWidth="1"/>
    <ellipse cx="48" cy="22" rx="6" ry="3.5" fill="var(--c2)" transform="rotate(35 48 22)" stroke="var(--ink)" strokeWidth="1"/>
    <ellipse cx="30" cy="13" rx="6" ry="4" fill="var(--c2)" stroke="var(--ink)" strokeWidth="1"/>
  </svg>
);

// Star/sparkle
Ill.Sparkle = ({ size = 18, color = 'var(--c1)' }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <path d="M12 2 L13.5 10.5 L22 12 L13.5 13.5 L12 22 L10.5 13.5 L2 12 L10.5 10.5 Z" fill={color} stroke="var(--ink)" strokeWidth="1" strokeLinejoin="round"/>
  </svg>
);

// flag
Ill.Flag = ({ size = 22 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <path d="M5 3 V 22" stroke="var(--ink)" strokeWidth="2" strokeLinecap="round"/>
    <path d="M5 4 L 18 5 L 15 9 L 18 13 L 5 12 Z" fill="var(--c1)" stroke="var(--ink)" strokeWidth="1.5" strokeLinejoin="round"/>
  </svg>
);

// eye
Ill.Eye = ({ size = 22 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <path d="M2 12 Q12 4 22 12 Q12 20 2 12 Z" fill="var(--c5)" stroke="var(--ink)" strokeWidth="1.5"/>
    <circle cx="12" cy="12" r="3" fill="var(--ink)"/>
    <circle cx="13" cy="11" r=".8" fill="var(--paper)"/>
  </svg>
);

// little plant shapes for the spending garden
Ill.Plant = ({ kind, color, height = 120 }) => {
  // height is the height of the plant body in px
  const baseProps = { stroke:'var(--ink)', strokeWidth:1.4, strokeLinejoin:'round', strokeLinecap:'round' };
  const W = 80;
  // map kind to a vector
  if (kind === 'flower') {
    return (
      <svg width={W} height={height} viewBox={`0 0 80 ${height}`} fill="none" style={{ overflow:'visible' }}>
        <path d={`M40 ${height} L40 ${24}`} stroke={'var(--c2)'} strokeWidth="3" strokeLinecap="round"/>
        <path d={`M40 ${height*0.55} Q26 ${height*0.5} 22 ${height*0.4}`} stroke="var(--c2)" strokeWidth="2.5" strokeLinecap="round"/>
        <ellipse cx="22" cy={height*0.4} rx="9" ry="4" fill="var(--c2)" {...baseProps} transform={`rotate(-30 22 ${height*0.4})`}/>
        {[0,72,144,216,288].map(deg => (
          <ellipse key={deg} cx="40" cy="14" rx="9" ry="14" fill={color} {...baseProps} transform={`rotate(${deg} 40 24)`}/>
        ))}
        <circle cx="40" cy="24" r="6" fill="var(--c4)" {...baseProps}/>
      </svg>
    );
  }
  if (kind === 'cactus') {
    return (
      <svg width={W} height={height} viewBox={`0 0 80 ${height}`} fill="none" style={{ overflow:'visible' }}>
        <rect x="32" y="20" width="16" height={height-22} rx="8" fill={color} {...baseProps}/>
        <path d={`M32 ${height*0.45} Q18 ${height*0.45} 18 ${height*0.6} L18 ${height*0.78} Q18 ${height*0.85} 26 ${height*0.85} L32 ${height*0.85}`} fill={color} {...baseProps}/>
        <path d={`M48 ${height*0.55} Q62 ${height*0.55} 62 ${height*0.7} L62 ${height*0.88} Q62 ${height*0.93} 54 ${height*0.93}`} fill={color} {...baseProps}/>
        <path d={`M40 26 Q40 20 40 14`} stroke={color} strokeWidth="14" strokeLinecap="round"/>
        <path d={`M40 26 Q40 20 40 14`} fill="none" {...baseProps}/>
        <circle cx="40" cy="14" r="3.5" fill="var(--c1)" {...baseProps}/>
      </svg>
    );
  }
  if (kind === 'leaf') {
    return (
      <svg width={W} height={height} viewBox={`0 0 80 ${height}`} fill="none" style={{ overflow:'visible' }}>
        <path d={`M40 ${height} L40 30`} stroke={'var(--c2)'} strokeWidth="3" strokeLinecap="round"/>
        <path d={`M40 ${height*0.7} Q24 ${height*0.65} 16 ${height*0.5}`} stroke="var(--c2)" strokeWidth="2" strokeLinecap="round"/>
        <path d={`M40 ${height*0.5} Q56 ${height*0.45} 64 ${height*0.3}`} stroke="var(--c2)" strokeWidth="2" strokeLinecap="round"/>
        <ellipse cx="16" cy={height*0.5} rx="10" ry="5" fill={color} {...baseProps} transform={`rotate(-30 16 ${height*0.5})`}/>
        <ellipse cx="64" cy={height*0.3} rx="10" ry="5" fill={color} {...baseProps} transform={`rotate(35 64 ${height*0.3})`}/>
        <ellipse cx="40" cy="22" rx="14" ry="22" fill={color} {...baseProps}/>
      </svg>
    );
  }
  if (kind === 'mushroom') {
    return (
      <svg width={W} height={height} viewBox={`0 0 80 ${height}`} fill="none" style={{ overflow:'visible' }}>
        <rect x="32" y={height*0.45} width="16" height={height*0.55} rx="6" fill="var(--paper-2)" {...baseProps}/>
        <path d={`M14 ${height*0.45} Q14 ${height*0.18} 40 ${height*0.18} Q66 ${height*0.18} 66 ${height*0.45} Z`} fill={color} {...baseProps}/>
        <circle cx="30" cy={height*0.32} r="3" fill="var(--paper)" {...baseProps}/>
        <circle cx="46" cy={height*0.26} r="2.5" fill="var(--paper)" {...baseProps}/>
        <circle cx="52" cy={height*0.38} r="2" fill="var(--paper)" {...baseProps}/>
      </svg>
    );
  }
  if (kind === 'tree') {
    return (
      <svg width={W} height={height} viewBox={`0 0 80 ${height}`} fill="none" style={{ overflow:'visible' }}>
        <rect x="36" y={height*0.45} width="8" height={height*0.55} fill="var(--c7)" {...baseProps}/>
        <circle cx="40" cy={height*0.32} r={height*0.22} fill={color} {...baseProps}/>
        <circle cx="26" cy={height*0.42} r={height*0.16} fill={color} {...baseProps}/>
        <circle cx="54" cy={height*0.42} r={height*0.16} fill={color} {...baseProps}/>
        <circle cx="34" cy={height*0.24} r="3" fill="var(--c4)" {...baseProps}/>
      </svg>
    );
  }
  if (kind === 'bud') {
    return (
      <svg width={W} height={height} viewBox={`0 0 80 ${height}`} fill="none" style={{ overflow:'visible' }}>
        <path d={`M40 ${height} L40 ${height*0.55}`} stroke="var(--c2)" strokeWidth="3" strokeLinecap="round"/>
        <ellipse cx="40" cy={height*0.5} rx="10" ry="13" fill={color} {...baseProps}/>
        <path d={`M40 ${height*0.6} Q34 ${height*0.55} 32 ${height*0.45}`} stroke={color} strokeWidth="4" strokeLinecap="round"/>
      </svg>
    );
  }
  // default sprout
  return (
    <svg width={W} height={height} viewBox={`0 0 80 ${height}`} fill="none" style={{ overflow:'visible' }}>
      <path d={`M40 ${height} L40 ${height*0.5}`} stroke="var(--c2)" strokeWidth="3" strokeLinecap="round"/>
      <ellipse cx="32" cy={height*0.55} rx="8" ry="4" fill={color} {...baseProps} transform={`rotate(-30 32 ${height*0.55})`}/>
      <ellipse cx="48" cy={height*0.55} rx="8" ry="4" fill={color} {...baseProps} transform={`rotate(30 48 ${height*0.55})`}/>
    </svg>
  );
};

// stylized source-tile icons
Ill.SrcIcon = ({ id }) => {
  switch (id) {
    case 'gpay': return (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
        <circle cx="12" cy="12" r="10" fill="var(--paper)" stroke="var(--ink)" strokeWidth="1.5"/>
        <path d="M8 12 a4 4 0 1 0 4 -4" stroke="var(--c5)" strokeWidth="2" fill="none" strokeLinecap="round"/>
        <path d="M12 8 h4" stroke="var(--c6)" strokeWidth="2" strokeLinecap="round"/>
      </svg>
    );
    case 'phonepe': return (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
        <rect x="3" y="3" width="18" height="18" rx="5" fill="var(--c3)" stroke="var(--ink)" strokeWidth="1.5"/>
        <text x="12" y="16" textAnchor="middle" fontFamily="Bricolage Grotesque" fontSize="11" fontWeight="800" fill="var(--paper)">₹</text>
      </svg>
    );
    case 'bank': return (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
        <path d="M3 10 L12 4 L21 10 Z" fill="var(--c2)" stroke="var(--ink)" strokeWidth="1.5" strokeLinejoin="round"/>
        <rect x="5" y="11" width="2" height="7" fill="var(--paper)" stroke="var(--ink)" strokeWidth="1.25"/>
        <rect x="11" y="11" width="2" height="7" fill="var(--paper)" stroke="var(--ink)" strokeWidth="1.25"/>
        <rect x="17" y="11" width="2" height="7" fill="var(--paper)" stroke="var(--ink)" strokeWidth="1.25"/>
        <rect x="3" y="19" width="18" height="2" fill="var(--ink)"/>
      </svg>
    );
    case 'pdf': return (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
        <path d="M6 3 H15 L19 7 V21 H6 Z" fill="var(--paper)" stroke="var(--ink)" strokeWidth="1.5" strokeLinejoin="round"/>
        <path d="M15 3 V7 H19" stroke="var(--ink)" strokeWidth="1.5" strokeLinejoin="round" fill="none"/>
        <text x="12.5" y="17" textAnchor="middle" fontFamily="Bricolage Grotesque" fontSize="6" fontWeight="800" fill="var(--c1)">PDF</text>
      </svg>
    );
    case 'card': return (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
        <rect x="2" y="6" width="20" height="13" rx="2" fill="var(--c4)" stroke="var(--ink)" strokeWidth="1.5"/>
        <rect x="2" y="9" width="20" height="2.5" fill="var(--ink)"/>
        <rect x="5" y="14" width="6" height="2.5" fill="var(--paper)" stroke="var(--ink)" strokeWidth="1"/>
      </svg>
    );
    case 'manual': return (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
        <path d="M4 18 L14 8 L17 11 L7 21 L3 22 L4 18 Z" fill="var(--c6)" stroke="var(--ink)" strokeWidth="1.5" strokeLinejoin="round"/>
        <path d="M14 8 L18 4 L20 6 L17 11 Z" fill="var(--paper)" stroke="var(--ink)" strokeWidth="1.5" strokeLinejoin="round"/>
      </svg>
    );
    default: return null;
  }
};

// Category icons (hand-drawn-ish)
Ill.CatIcon = ({ id, size = 22, color }) => {
  const stroke = 'var(--ink)';
  const fill = color || (CAT_BY_ID[id]?.color) || 'var(--c1)';
  switch (id) {
    case 'food': return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
        <path d="M3 13 Q12 4 21 13 Z" fill={fill} stroke={stroke} strokeWidth="1.5" strokeLinejoin="round"/>
        <rect x="2" y="13" width="20" height="2" fill={stroke}/>
        <path d="M8 9 L9 7 M12 8 L12 6 M16 9 L17 7" stroke={stroke} strokeWidth="1.5" strokeLinecap="round"/>
      </svg>
    );
    case 'transport': return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
        <path d="M3 18 V11 L7 7 H17 L21 11 V18" fill={fill} stroke={stroke} strokeWidth="1.5" strokeLinejoin="round"/>
        <circle cx="7" cy="19" r="2.2" fill="var(--paper)" stroke={stroke} strokeWidth="1.5"/>
        <circle cx="17" cy="19" r="2.2" fill="var(--paper)" stroke={stroke} strokeWidth="1.5"/>
        <rect x="9" y="10" width="6" height="3" fill="var(--paper)" stroke={stroke} strokeWidth="1.25"/>
      </svg>
    );
    case 'groceries': return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
        <path d="M5 8 H19 L17 21 H7 Z" fill={fill} stroke={stroke} strokeWidth="1.5" strokeLinejoin="round"/>
        <path d="M9 8 Q9 3 12 3 Q15 3 15 8" stroke={stroke} strokeWidth="1.5" fill="none"/>
      </svg>
    );
    case 'shopping': return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
        <path d="M5 8 H19 V21 H5 Z" fill={fill} stroke={stroke} strokeWidth="1.5" strokeLinejoin="round"/>
        <path d="M8 8 V6 a4 4 0 0 1 8 0 V8" stroke={stroke} strokeWidth="1.5" fill="none" strokeLinecap="round"/>
        <path d="M5 8 L19 8" stroke={stroke} strokeWidth="1.5"/>
      </svg>
    );
    case 'bills': return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
        <path d="M6 3 H18 V22 L15 20 L12 22 L9 20 L6 22 Z" fill={fill} stroke={stroke} strokeWidth="1.5" strokeLinejoin="round"/>
        <path d="M9 8 H15 M9 12 H15 M9 16 H13" stroke={stroke} strokeWidth="1.5" strokeLinecap="round"/>
      </svg>
    );
    case 'rent': return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
        <path d="M3 12 L12 4 L21 12" stroke={stroke} strokeWidth="1.5" strokeLinejoin="round" fill="none"/>
        <path d="M5 11 V21 H19 V11" fill={fill} stroke={stroke} strokeWidth="1.5" strokeLinejoin="round"/>
        <rect x="10" y="14" width="4" height="7" fill="var(--paper)" stroke={stroke} strokeWidth="1.25"/>
      </svg>
    );
    case 'health': return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
        <rect x="3" y="6" width="18" height="14" rx="2" fill={fill} stroke={stroke} strokeWidth="1.5"/>
        <path d="M12 9 V17 M8 13 H16" stroke="var(--paper)" strokeWidth="2.5" strokeLinecap="round"/>
      </svg>
    );
    case 'fun': return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
        <rect x="3" y="5" width="18" height="14" rx="2" fill={fill} stroke={stroke} strokeWidth="1.5"/>
        <path d="M9 8 V16 L16 12 Z" fill="var(--paper)" stroke={stroke} strokeWidth="1.25" strokeLinejoin="round"/>
      </svg>
    );
    case 'transfer': return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
        <path d="M4 8 H18 L15 5 M20 16 H6 L9 19" stroke={stroke} strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" fill="none"/>
      </svg>
    );
    case 'services': return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
        <path d="M14.5 5.5 a4 4 0 0 0 4.9 4.9 L11 18.8 a2 2 0 0 1 -2.8 -2.8 Z" stroke={stroke} strokeWidth="1.75" strokeLinejoin="round" fill="none"/>
      </svg>
    );
    case 'refund': return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
        <path d="M9 7 L5 11 L9 15 M5 11 H15 a4 4 0 0 1 0 8 H12" stroke={stroke} strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" fill="none"/>
      </svg>
    );
    default: return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
        <circle cx="12" cy="12" r="7" stroke={stroke} strokeWidth="1.75" fill="none"/>
        <circle cx="12" cy="12" r="1.5" fill={stroke}/>
      </svg>
    );
  }
};

window.Ill = Ill;
