const proofText = {
  tr: {
    title:"Bu bölüm yardımsız bitirilebilir mi?",
    passed:(colours,n,budget)=>`Kontrol geçti. Her renkten üç top var, hepsi ${colours+1} yuvaya kurallara uygun yerleştirilmiş. Oyun ${budget} başlangıç hamlesi veriyor. Kontrolde toplar ${n} hamlede, ek hak kullanmadan sıralandı.`,
    limit:"Aynı tahtayı farklı hamle haklarıyla dene", normal:"Oyundaki başlangıç hakkı", exact:"Tam gereken kadar", short:"Bir hamle eksik",
    blocked:(budget,n)=>`Reddedildi. Hak ${budget} hamle, en kısa çözüm ${n} hamle. Bu hakla bölüm oyuncuya verilmez.`,
    accepted:(budget,n)=>`Kabul edildi. ${budget} hamle hakkıyla ${n} hamlelik çözüm tamamlanabiliyor.`,
    preview:"Aşağıdaki kopyada çözümün hamlelerini izleyebilirsin.", locked:"Çözümü deneme bitince görebilirsin. Şimdi incelemek için “Zorluk seç” ekranını kullanabilirsin.",
    step:"Sonraki hamleyi göster", reset:"Çözümü başa al", begin:"Başlangıç tahtası",
    move:(i,m)=>`${i}. hamle · ${m.ball} topu ${m.from+1}. yuvadan ${m.to+1}. yuvaya taşındı.`,
    left:n=>`Kalan hak: ${n}`, won:"Toplar sıralandı. Oyun kazanıldı.", tube:"Yuva"
  },
  en: {
    title:"Can this level be won without a booster?",
    passed:(colours,n,budget)=>`Check passed. Each colour has three balls and all ${colours+1} tubes respect capacity. The game gives you ${budget} moves. The check sorted the board in ${n} without a booster.`,
    limit:"Try a different move allowance on the same board", normal:"Game allowance", exact:"Exactly enough", short:"One move short",
    blocked:(budget,n)=>`Rejected. The allowance is ${budget} and the shortest solution takes ${n}. The game would withhold this board with that allowance.`,
    accepted:(budget,n)=>`Accepted. The ${n}-move solution fits the allowance of ${budget}.`,
    preview:"Follow the solution on this copy of the board.", locked:"You can see the solution after the attempt ends. To try a replay now, open “Choose a difficulty”.",
    step:"Show next move", reset:"Restart replay", begin:"Starting board",
    move:(i,m)=>`Move ${i} · ${m.ball} moved from tube ${m.from+1} to tube ${m.to+1}.`,
    left:n=>`Moves left: ${n}`, won:"All colours sorted. The game is won.", tube:"Tube"
  }
};

class ValidationPanel {
  constructor() {
    this.index = 0;
    el("proof-mode").onchange = () => { this.index = 0; this.check(); this.draw(); };
    el("proof-step").onclick = () => { this.index++; this.draw(); };
    el("proof-reset").onclick = () => { this.index = 0; this.draw(); };
    el("proof-panel").ontoggle = () => { if (el("proof-panel").open) this.draw(); };
  }

  bind(tubes, proof, language, allowReplay) {
    if (this.proof !== proof || this.allowReplay !== allowReplay) {
      this.tubes = tubes;
      this.proof = this.result = proof;
      this.allowReplay = allowReplay;
      this.index = 0;
      el("proof-mode").value = "normal";
    }
    this.text = proofText[language];
    el("proof-title").textContent = this.text.title;
    if (el("proof-panel").open) this.draw();
  }

  check() {
    const mode = el("proof-mode").value;
    const budget = this.proof.shortest - (mode === "short" ? 1 : 0);
    this.result = mode === "normal" ? this.proof :
      validatePuzzle(this.tubes, budget, generator.distances, this.proof.shortest);
  }

  draw() {
    const t = this.text;
    el("proof-summary").textContent = t.passed(this.tubes.length-1, this.proof.shortest, this.proof.budget);
    el("proof-hint").textContent = this.allowReplay ? t.preview : t.locked;
    el("proof-controls").hidden = !this.allowReplay;
    if (!this.allowReplay) return;
    el("proof-label").textContent = t.limit;
    for (const option of el("proof-mode").options) option.textContent = t[option.value];
    const {ok, moves, budget, shortest} = this.result;
    el("proof-outcome").textContent = ok ? t.accepted(budget,shortest) : t.blocked(budget,shortest);
    el("proof-replay").hidden = !ok;
    if (!ok) return;
    let board = this.tubes;
    for (const move of moves.slice(0, this.index)) board = transfer(board, move.from, move.to);
    const view = bfsPanel.miniature(board);
    Array.from(view.children).forEach((slot,i) => { slot.dataset.number = i+1; });
    el("proof-board").replaceChildren(view);
    const caption = this.index ? t.move(this.index, moves[this.index-1]) : t.begin;
    const finished = this.index === moves.length;
    el("proof-state").textContent = [caption, t.left(budget-this.index), finished ? t.won : ""].filter(Boolean).join(" · ");
    el("proof-step").textContent=t.step; el("proof-step").disabled=finished;
    el("proof-reset").textContent=t.reset; el("proof-reset").disabled=this.index===0;
  }
}
