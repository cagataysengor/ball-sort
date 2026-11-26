// Search runs only while the viewer asks for steps. Nodes keep their physical
// layout so the reverse transfer remains visible even when keys merge layouts.
// Use one symmetry for the whole final frame, including the legal move to the parent.
function alignToTarget(found, target) {
  const orders=target.length===5 ? fourColorOrders : ["ABC"];
  for(const order of orders){
    const recolour=tube=>[...tube].map(ball=>order["ABCD".indexOf(ball)]).join("");
    const tubes=found.map(recolour);
    if(boardKey(tubes)!==boardKey(target))continue;
    const used=new Set();
    const indices=target.map(tube=>{
      const i=tubes.findIndex((value,index)=>value===tube && !used.has(index));
      used.add(i);
      return i;
    });
    return board=>indices.map(i=>recolour(board[i]));
  }
  throw new Error("The discovered board does not match the target.");
}

class ReverseSearch {
  constructor(target) {
    this.target=target;
    this.keyOf=target.length===5 ? patternKey : boardKey;
    this.targetKey=this.keyOf(target);
    const solved=["", ...[..."ABCD".slice(0,target.length-1)].map(c=>c.repeat(3))];
    const root={board:solved, depth:0};
    this.queue=[root];
    this.head=0;
    this.seen=new Set([this.keyOf(solved)]);
    this.found=this.seen.has(this.targetKey) ? root : null;
    this.displayBoard=this.found?alignToTarget(root.board,target):board=>board;
    this.current=null;
    this.children=[];
  }

  step() {
    if(this.found || this.head===this.queue.length)return;
    const node=this.queue[this.head++];
    this.current=node;
    this.children=[];
    for(const board of predecessors(node.board)){
      const key=this.keyOf(board);
      const duplicate=this.seen.has(key);
      const child={board,depth:node.depth+1};
      this.children.push({child,duplicate});
      if(duplicate)continue;
      this.seen.add(key);
      this.queue.push(child);
      if(key===this.targetKey){
        this.found=child;
        this.displayBoard=alignToTarget(board,this.target);
        break;
      }
    }
  }
}

const searchText={
  tr:{
    title:n=>`Bu tahta neden en az ${n} hamle istiyor? Aramayı yeniden izle`,
    intro:"Oyunun seçtiği tahtanın en kısa çözümü önceden hesaplandı. Burada hesabı yeniden izleyebilirsin. Arama, topların sıralanmış hâlinden başlar. Önce tek hamlede çözülen tahtalara, sonra en az iki hamle isteyenlere bakar. En kısa çözümü aynı uzunlukta olan tahtalar bir grup oluşturur. Bu gruba katman denir.",
    totalLabel:"Toplam kaç tahta incelendi?", total:n=>n+" tahta",
    distanceLabel:"İncelenen tahtanın en kısa çözümü", distance:n=>n+" hamle",
    group:(d,i,n)=>`${d} hamlelik grupta incelenen tahta: ${i} / ${n}`,
    current:"Aramanın baktığı tahta", start:"Aramanın başladığı tahta", target:"Senin bölüme başladığın tahta",
    step:"Bir tahta incele", layer:"Bu grubu tara", layerNext:"Sıradaki grubu tara", reset:"Gösterimi başa al",
    ready:"İlk tahta zaten çözülmüş. Renklerin hangi yuvada toplandığı sonucu değiştirmez. Başlamak için “Bir tahta incele”ye bas.",
    same:d=>`Sıradaki tahta da ${d} hamlede çözülüyor. Bir tahta daha incelediğinde toplam artacak, hamle sayısı aynı kalacak.`,
    next:d=>`Bu gruptaki bütün tahtalar incelendi. Sırada en kısa çözümü ${d} hamle olan tahtalar var.`,
    finished:d=>`Arama senin tahtanı ${d} hamlelik grupta buldu. Daha az hamleyle çözülseydi önceki gruplardan birinde bulunurdu.`,
    first:(ball,from,to)=>`Oyunda ${ball} topunu ${from}. yuvadan ${to}. yuvaya taşırsan aramanın baktığı tahtaya ulaşırsın.`,
    more:"Aramanın ayrıntıları", queue:"Sıradaki ilk üç tahta", children:"İncelenen tahtaya tek hamleyle ulaşabilen dizilimler",
    size:"Sırada", unique:"Bulunan toplam tahta", added:"Sıraya alındı", seen:"Daha önce görüldü", match:"Senin tahtan",
    none:"İlk tahta incelenince dizilimler burada görünür.", empty:"Sırada tahta kalmadı.", unreachable:"Arama tamamlandı. Tahta bulunamadı.", blank:"boş"
  },
  en:{
    title:n=>`Why does this board take at least ${n} ${n===1?"move":"moves"}? Replay the search`,
    intro:"The game selected a board whose shortest solution was already recorded. Here you can run the search again. It starts with sorted balls and looks at boards one move from a win, then two moves away, and so on. Boards with the same shortest solution length form a group called a layer.",
    totalLabel:"How many boards have been checked?", total:n=>n+(n===1?" board":" boards"),
    distanceLabel:"Shortest solution for the board being checked", distance:n=>n+(n===1?" move":" moves"),
    group:(d,i,n)=>`Boards checked in the ${d}-move group: ${i} of ${n}`,
    current:"Board the search is checking", start:"Where the search begins", target:"Your board at the start of the level",
    step:"Check one board", layer:"Scan this group", layerNext:"Scan the next group", reset:"Restart replay",
    ready:"The first board is already solved. Each colour can finish in any tube. Select “Check one board” to begin.",
    same:d=>`The next board also takes ${d} ${d===1?"move":"moves"} to solve. Checking it will increase the board count while the move count stays the same.`,
    next:d=>`Every board in this group has been checked. The next group contains boards whose shortest solution takes ${d} ${d===1?"move":"moves"}.`,
    finished:d=>`The search found your board in the ${d}-move group. A shorter solution would have put it in an earlier group.`,
    first:(ball,from,to)=>`In the game, move ${ball} from tube ${from} to tube ${to} to reach the board the search was checking.`,
    more:"Search details", queue:"Next three boards", children:"Boards one legal move from the board being checked",
    size:"Waiting", unique:"Total discovered", added:"Added to queue", seen:"Already seen", match:"Your board",
    none:"Layouts will appear here after the first check.", empty:"No boards left to check.", unreachable:"Search complete. Board not found.", blank:"empty"
  }
};

class SearchPanel {
  constructor(){
    this.panel=document.getElementById("bfs");
    this.frame=null;
    this.panel.ontoggle=()=>{if(this.panel.open)this.draw();else this.stop();};
    this.element("step").onclick=()=>{this.search.step();this.draw();};
    this.element("layer").onclick=()=>this.advanceLayer();
    this.element("reset").onclick=()=>{this.stop();this.search=new ReverseSearch(this.target);this.draw();};
  }
  element(name){return document.getElementById("bfs-"+name);}
  bind(target,language,shortest){
    const changed=this.target!==target;
    if(!changed && this.language===language)return;
    this.language=language;
    this.shortest=shortest;
    if(changed){this.stop();this.target=target;this.search=null;}
    this.element("title").textContent=target?searchText[language].title(shortest):"";
    if(this.panel.open && target)this.draw();
  }
  stop(){
    if(this.frame!==null)cancelAnimationFrame(this.frame);
    this.frame=null;
  }
  advanceLayer(){
    const search=this.search, depth=search.queue[search.head]?.depth;
    if(depth===undefined||search.found||this.frame!==null)return;
    const batch=()=>{
      this.frame=null;
      if(!this.panel.open || this.search!==search)return;
      const deadline=performance.now()+10;
      do{search.step();}while(!search.found && search.queue[search.head]?.depth===depth && performance.now()<deadline);
      if(!search.found && search.queue[search.head]?.depth===depth)this.frame=requestAnimationFrame(batch);
      this.draw();
    };
    this.frame=requestAnimationFrame(batch);
    this.draw();
  }
  miniature(board){
    const view=document.createElement("div");
    view.className="mini-board";
    view.setAttribute("role","img");
    view.setAttribute("aria-label",board.map(t=>t||searchText[this.language].blank).join(" / "));
    for(const tube of board){
      const slot=document.createElement("span");slot.className="mini-tube";
      for(const letter of tube){
        const ball=document.createElement("span");ball.className="mini-ball "+letter;
        ball.textContent=letter;slot.append(ball);
      }
      view.append(slot);
    }
    return view;
  }
  card(node,label,found=false){
    const card=document.createElement("div");card.className=found?"search-card found":"search-card";
    card.append(this.miniature(this.search.displayBoard(node.board)),label);
    return card;
  }
  draw(){
    if(!this.target)return;
    const t=searchText[this.language], s=this.search??=new ReverseSearch(this.target);
    const node=s.current??s.queue[0];
    const depth=node.depth;
    // The queue is ordered by depth. All boards in a group are known before its first check.
    const groupStart=s.queue.findIndex(entry=>entry.depth===depth);
    const nextGroup=s.queue.findIndex(entry=>entry.depth>depth);
    const groupSize=(nextGroup<0?s.queue.length:nextGroup)-groupStart;
    const checked=s.head-groupStart;
    for(const [id,key] of [["more","more"],["target-title","target"],["step","step"],["reset","reset"],["queue-title","queue"],["children-title","children"],["total-label","totalLabel"],["distance-label","distanceLabel"]])this.element(id).textContent=t[key];
    this.element("intro").textContent=t.intro;
    this.element("total").textContent=t.total(s.head);
    this.element("distance").textContent=t.distance(depth);
    this.element("group-label").textContent=t.group(depth,checked,groupSize);
    const progress=this.element("group");
    progress.max=groupSize;
    progress.value=checked;
    this.element("target").replaceChildren(this.miniature(this.target),t.distance(this.shortest));
    this.element("current-title").textContent=s.current?t.current:t.start;
    this.element("current").replaceChildren(this.miniature(s.displayBoard(node.board)),t.distance(depth));
    const left=s.queue.length-s.head;
    const next=s.queue[s.head];
    this.element("layer").textContent=next && next.depth>depth?t.layerNext:t.layer;
    let status=t.ready;
    if(s.found)status=t.finished(s.found.depth);
    else if(!next)status=t.unreachable;
    else if(s.current)status=next.depth===depth?t.same(depth):t.next(next.depth);
    this.element("status").textContent=status;
    if(s.found && s.current){
      const parent=s.displayBoard(s.current.board);
      const from=this.target.findIndex((tube,i)=>tube.length>parent[i].length);
      const to=this.target.findIndex((tube,i)=>tube.length<parent[i].length);
      this.element("status").textContent+=" "+t.first(this.target[from].at(-1),from+1,to+1);
    }
    this.element("count").textContent=t.size+" "+left+" · "+t.unique+" "+s.seen.size;
    this.element("queue").replaceChildren(...s.queue.slice(s.head,s.head+3).map(n=>this.card(n,t.distance(n.depth))));
    if(!left)this.element("queue").textContent=t.empty;
    this.element("children").replaceChildren(...s.children.map(({child,duplicate})=>this.card(child,child===s.found?t.match:duplicate?t.seen:t.added,child===s.found)));
    if(!s.children.length)this.element("children").textContent=t.none;
    this.element("step").disabled=this.element("layer").disabled=!!s.found||!left||this.frame!==null;
  }
}
