// Each palette supplies two stops per square, the frame inlay and a surface.
// All patterns are drawn only on changes of material, never on a clock tick.
export const finishes = {
  rosewood: ['Rosewood', '#ffdac6', '#daac8c', '#964b4d', '#58293a', '#d7956b', 'timber'],
  bamboo: ['Bamboo', '#fff4ba', '#e4c283', '#ab8043', '#88532a', '#dfb059', 'bamboo'],
  espresso: ['Espresso', '#e2c499', '#b59474', '#644335', '#392724', '#dda66c', 'timber'],
  birch: ['Birch', '#fff6dc', '#ecdab7', '#ac9276', '#907050', '#f6daa6', 'timber'],
  carrara: ['Carrara', '#ffffff', '#dce3e6', '#7a8693', '#434457', '#c4dbef', 'marble'],
  jade: ['Jade', '#f4edcc', '#b2d5bb', '#236353', '#08362f', '#efbc74', 'marble'],
  onyx: ['Onyx', '#b2a9a8', '#827e88', '#312c38', '#131621', '#dda257', 'vein'],
  delft: ['Delft', '#fffdeb', '#d6e7f0', '#396ab2', '#143275', '#96c7fe', 'porcelain'],
  terracotta: ['Terracotta', '#ffefb6', '#f5c397', '#d06d48', '#a24231', '#f9bc81', 'tile'],
  bazaar: ['Saffron', '#ffdf62', '#ebb24a', '#394566', '#162643', '#ffd261', 'tile'],
  midnight: ['Midnight', '#8996c3', '#6476a2', '#203364', '#112143', '#b9c5ff', 'stars'],
  aurora: ['Aurora', '#a3f6d1', '#75c5c6', '#39457f', '#282356', '#81efd6', 'aurora'],
  circuit: ['Circuit', '#91d3ca', '#69aaa6', '#18445d', '#08273b', '#62f9ec', 'circuit'],
  blueprint: ['Blueprint', '#97c4f7', '#609bd8', '#154a93', '#082d61', '#d4eafa', 'grid'],
  sunset: ['Sunset', '#ffdba7', '#f69786', '#914687', '#4a215d', '#ff9db3', 'sunset'],
  reef: ['Coral reef', '#ffebcd', '#ffb7a4', '#269798', '#12606d', '#ffc39d', 'waves'],
  sakura: ['Sakura', '#fff5f9', '#f8d7e7', '#ba748f', '#924760', '#ffbacc', 'petals'],
  honey: ['Honeycomb', '#ffebaa', '#f5c975', '#815334', '#473324', '#ffa63e', 'honey'],
};

// Small repeatable variations make adjacent tiles feel related without seams
// or changing the pattern when a new preview is drawn.
export function surface(c, pattern, x, y, r, f, light) {
  if (!pattern) return;
  c.save();
  c.translate(x, y);
  c.beginPath();
  c.rect(0, 0, 59, 59);
  c.clip();
  c.lineWidth = 1;
  c.strokeStyle = light ? '#ffffff44' : '#fffedf2f';
  const n = (r * 17 + f * 31) % 23;
  function line(d) {
    c.stroke(new Path2D(d));
  }
  switch (pattern) {
    case 'timber':
    case 'bamboo':
      if (pattern === 'bamboo') {
        c.rotate(Math.PI / 2);
        c.translate(0, -59);
      }
      for (let i = -2; i < 65; i += 3) {
        c.strokeStyle = (i + n) % 4 === 0 ? '#35140120' : '#ffe6bd38';
        const d = pattern === 'timber' ? 4 * Math.sin(i * 0.2 + n) : 0.5;
        c.beginPath();
        c.moveTo(i, -1);
        c.bezierCurveTo(i + d, 15, i - d * 1.7, 34, i + 1, 61);
        c.stroke();
      }
      if (pattern === 'bamboo') {
        c.fillStyle = '#74310818';
        c.fillRect(0, 17, 59, 2);
        c.fillRect(0, 39, 59, 2);
      }
      break;
    case 'vein':
    case 'marble':
      if (n % 2) c.transform(-1, 0, 0, 1, 59, 0);
      c.translate(0, n - 11);
      c.strokeStyle = pattern === 'vein' ? '#ffd57a83' : light ? '#59678638' : '#c1e0eb52';
      line('M-1 46L12 36 17 35 25 29 29 22 46 15 61 0M25 29L41 29 50 35 61 31');
      c.strokeStyle = '#ffffff15';
      c.lineWidth = 7;
      line('M-5 52L16 38 24 29 42 22 64 3');
      c.lineWidth = 1;
      c.strokeStyle = '#ffffff47';
      line('M-5 10L11 13 14 21 25 29M25 29L19 44 15 64');
      break;
    case 'porcelain':
      c.strokeStyle = light ? '#16498743' : '#daf4ff58';
      c.strokeRect(3, 3, 53, 53);
      for (let i = 0; i < 4; i++) {
        line('M4 4Q21 3 4 16Q16 7 16 16Q7 16 16 4');
        c.translate(59, 0);
        c.rotate(Math.PI / 2);
      }
      break;
    case 'tile':
      c.strokeStyle = '#341a2e33';
      c.strokeRect(0.5, 0.5, 58, 58);
      c.strokeStyle = light ? '#aa662b44' : '#ffdb9255';
      c.strokeRect(4, 4, 51, 51);
      line('M0 15L15 0M44 0L59 15M0 44L15 59M44 59L59 44');
      break;
    case 'stars':
    case 'aurora':
      if (pattern === 'aurora') {
        c.fillStyle = light ? '#ffffee24' : '#7aebd928';
        c.fill(new Path2D('M-2 12Q30 47 62 20V33Q30 57 -2 15Z'));
      }
      for (let i = 0; i < 12; i++) {
        c.fillStyle = i % 4 === 0 ? '#fffbee99' : '#fffbee66';
        const a = ((n + i * 17) % 53) + 3,
          b = ((n * 7 + i * i * 19) % 53) + 3;
        c.fillRect(a, b, 1.3, 1.3);
        if (i === 0) {
          c.fillRect(a - 2, b, 5, 1);
          c.fillRect(a, b - 2, 1, 5);
        }
      }
      break;
    case 'circuit':
      if (n % 2) c.transform(-1, 0, 0, 1, 59, 0);
      c.strokeStyle = light ? '#123e5535' : '#3dfdd24a';
      line('M0 8H9L20 19H28M0 14H6L14 22V36M27 59V52L38 41H59M48 59V50H59M51 0V14L43 22');
      for (const [a, b] of [
        [29, 19],
        [14, 38],
        [42, 23],
      ]) {
        c.beginPath();
        c.arc(a, b, 2, 0, Math.PI * 2);
        c.stroke();
      }
      break;
    case 'grid':
      for (let i = 0; i < 60; i += 12) {
        c.fillStyle = '#c6e1ff1c';
        c.fillRect(0, i, 59, 1);
        c.fillRect(i, 0, 1, 59);
      }
      c.strokeStyle = '#d0f2ff82';
      line('M0 0H6M0 0V6M59 59H53M59 59V53');
      break;
    case 'sunset':
      for (let i = 1; i <= 8; i++) {
        c.fillStyle = '#5012411c';
        c.fillRect(0, i * 7, 59, i / 3);
      }
      break;
    case 'waves':
      for (let i = 0; i < 6; i++) {
        line('M-2 4Q6 -4 14 4T30 4T46 4T62 4');
        c.translate(0, 10);
      }
      break;
    case 'petals':
      c.translate(n % 2 ? 9 : 49, n % 3 ? 9 : 49);
      c.fillStyle = light ? '#db719a49' : '#ffced647';
      for (let i = 0; i < 5; i++) {
        c.beginPath();
        c.ellipse(0, -6, 2.4, 5, 0, 0, Math.PI * 2);
        c.fill();
        c.rotate((Math.PI * 2) / 5);
      }
      break;
    case 'honey':
      c.strokeStyle = light ? '#a45b0036' : '#ffce5b38';
      for (let i = 0; i < 5; i++)
        for (let j = 0; j < 5; j++) {
          const a = i * 15,
            b = j * 17 + (i % 2) * 8.5;
          c.beginPath();
          for (let k = 0; k < 6; k++)
            c.lineTo(a + 10 * Math.cos((k * Math.PI) / 3), b + 9.8 * Math.sin((k * Math.PI) / 3));
          c.closePath();
          c.stroke();
        }
      break;
  }
  c.restore();
}
