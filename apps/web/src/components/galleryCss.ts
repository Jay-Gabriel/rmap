export const galleryCss=`
.rm.gallery{background:#FBF8F3;color:#161615;--coral:#F25433;overflow-wrap:anywhere}
.gallery main{width:min(1280px,94%)}
.gallery header{background:#fff}
.gallery header>div{width:100%;padding:0 20px;height:55px;min-height:0;gap:0}
.gallery header .logo{width:108px;padding:0;justify-content:flex-start}
.gallery header .back{order:1;margin-right:10px}
.gallery header .row:last-child{order:2}
.gallery header .row{flex-wrap:nowrap}
.gallery header button{padding:0 8px}
.gallery .links{margin-right:auto;gap:24px;padding-left:28px}
.gallery .links button{color:#575550;font-weight:500;font-size:14px;padding:0;height:55px}
.gallery .links button:hover{color:#161615}
.gallery main{padding-top:18px}
.gallery .primary{font-weight:600}
.gallery .outline{font-weight:600}
.gallery h2{font-size:clamp(18px,1.7vw,22px);letter-spacing:-.02em}
.gallery h1{font-size:clamp(26px,2.8vw,38px);line-height:1.15;margin:4px 0}
.gallery .bento{display:grid;grid-template-columns:minmax(0,1.55fr) minmax(320px,1fr);gap:16px}
.gallery .panel,.gallery .lead{border-radius:20px;background:#FFFFFF;border:1px solid var(--line);overflow:hidden}
.gallery .lead{display:flex;flex-direction:column;padding:8px}
.gallery .panel{padding:20px;display:flex;flex-direction:column;gap:12px}
.gallery .hero{position:relative;isolation:isolate;display:flex;align-items:flex-end;min-height:clamp(260px,22vw,420px);flex:1;color:#fff;padding:clamp(18px,2vw,32px);border-radius:12px;overflow:hidden;text-shadow:0 1px 6px rgba(0,0,0,.45)}
.gallery .hero>.frame,.gallery .hero:after{position:absolute;inset:0;z-index:-2}
.gallery .hero:after{content:'';z-index:-1;background:linear-gradient(20deg,rgba(22,22,21,.78),transparent 68%),linear-gradient(90deg,rgba(22,22,21,.22),transparent)}
.gallery .hero a{background:rgba(22,22,21,.56);border:1px solid rgba(255,255,255,.45);color:#fff;padding:0 14px;min-height:36px;border-radius:999px;font-size:13.5px}
.gallery .hero a:hover{background:rgba(22,22,21,.76)}
.gallery .frame{display:grid;position:relative;place-items:center;overflow:hidden;container-type:size;background:#F3EEE7}
.gallery .photo{object-fit:cover;width:100%;height:100%;position:absolute;inset:0}
.gallery .sprite{position:absolute;width:max(102cqw,204cqh);aspect-ratio:2;transition:transform .35s}
.gallery .credit{position:absolute;top:8px;right:8px;color:#fff;background:rgba(22,22,21,.64);font-size:11px;padding:2px 7px;border-radius:999px;font-weight:500}
.gallery .avatar{display:grid;place-items:center;background:#F3EEE7;color:#161615;width:44px;height:44px;padding:0;min-width:44px;position:relative;border-radius:50%;border:2px solid #FFFFFF;overflow:hidden;text-shadow:none}
.gallery .rail{padding:12px 8px 6px}
.gallery .rail button:not(.primary){color:#161615;font-weight:600;padding:0 6px}
.gallery .tiles{display:grid;gap:16px;grid-template-columns:repeat(auto-fit,minmax(min(100%,max(210px,calc((100% - 64px) / 5))),1fr))}
.gallery .tiles>*{min-width:0}
.gallery .clip>a,.gallery .card>.frame{display:grid;position:relative;padding:0;width:100%;height:clamp(148px,11.5vw,216px);border-radius:14px;overflow:hidden}
.gallery .clip>a{grid-template-columns:100%;grid-template-rows:100%;justify-items:center}
.gallery .clip .frame{width:100%;height:100%}
.gallery .play{position:absolute;display:grid;place-items:center;background:rgba(22,22,21,.6);border:1px solid rgba(255,255,255,.5);width:44px;height:44px;color:#fff;border-radius:50%}
.gallery .clip button{padding:0;min-height:32px;font-weight:600;font-size:15px;color:#161615;text-align:left;margin-top:6px}
.gallery .clip p{font-size:13.5px;color:#575550}
.gallery .clip small{font-size:12px;color:#7C7973;font-variant-numeric:tabular-nums}
.gallery .clip svg{flex:none}
.gallery .card{padding:0;border:none;border-radius:14px;background:none;box-shadow:none;gap:4px}
.gallery .card h3{margin-top:6px;font-size:16px}
.gallery .card:hover h3,.gallery .clip button:hover{color:var(--coral)}
.gallery .card:hover .sprite,.gallery .clip a:hover .sprite{transform:scale(1.04)}
.gallery .tabs .active{background:none;border-bottom:2px solid var(--coral);border-radius:0}
.gallery .tabs{padding:0;scroll-margin-top:64px}
.gallery section{margin-top:20px}
.gallery section>.row:first-child{margin-bottom:10px}
.gallery .ideas{gap:0;padding-block:12px}
.gallery .ideas button{flex:1;border-bottom:1px solid var(--line);border-radius:0;color:#161615;text-align:left;font-size:clamp(15px,1.2vw,18px);font-weight:600;padding:8px 0;gap:12px}
.gallery .ideas button:last-child{border:0}
.gallery .ideas span{flex:1}
.gallery .ideas small{display:block;font-weight:400;color:#575550}
.gallery .chip{background:#F3EEE7;color:#161615}
.gallery .grid .card:only-child{max-width:520px}
@media(max-width:940px){.gallery .bento{grid-template-columns:100%}.gallery .rail{padding:10px 6px 4px}}
@media(max-width:859px){
  .gallery header .links,.gallery header .back .wide{display:none}
  .gallery header .back{order:0;margin-right:0}
}
@media(max-width:760px){
.gallery .tiles{grid-template-columns:100%}
.gallery .hero{min-height:240px}
.gallery .clip>a,.gallery .card>.frame{height:48vw}
.gallery header>div{padding:0 12px;gap:4px}
.gallery header .logo{width:auto}

.gallery .rail .primary{width:100%}
.gallery .rail button:not(.primary){padding:0 4px;font-size:13px}
.gallery .rail>.row{justify-content:flex-start;gap:8px;width:100%}
.gallery .rail>.row.spread{justify-content:space-between}
.gallery .avatar{height:40px;width:40px;min-width:40px}
}
.gallery .clip.with-cover>a{aspect-ratio:3/4;height:auto;max-width:280px}
.gallery .with-cover .play{bottom:10px;right:10px;background:#181614bd}
.gallery .clip:not(.with-cover) .photo{object-fit:contain}
@media(max-width:760px){
  .gallery .tiles:has(.with-cover){grid-template-columns:repeat(2,minmax(0,1fr));gap:16px 10px}
  .gallery .tiles:has(.with-cover) .clip:only-child{grid-column:1/-1}
  .gallery .clip button{overflow-wrap:anywhere;font-size:14px}
}
.rm.branch{background:#fffcf8;color:#231f1d}
.branch main{width:min(920px,92%)}
.branch main{padding-top:16px}
.branch .branch-tools{display:flex;align-items:center;justify-content:space-between;margin-bottom:14px}
.branch .branch-tools button{font-size:14px;padding:0 6px;min-height:44px;color:#554f4a}
.branch .branch-tools>button{padding-left:0}
.branch .branch-tools button:hover{color:#a92d14}
.branch .intro,.branch .heading,.branch footer{display:flex;align-items:center;justify-content:space-between;gap:16px}
.branch .eyebrow{font-size:14px;font-weight:600;color:#99402a}
.branch h1{font-size:38px;letter-spacing:-1.3px;margin:6px 0;text-wrap:balance}
.branch .address,.branch .facts,.branch .facts>span{display:flex;align-items:center;gap:7px;color:#554f4a;font-size:15px}
.branch .facts{flex-wrap:wrap;gap:10px 20px;margin-top:12px}
.branch .facts p{width:100%}
.branch .facts strong{color:#17703a}
.branch .address svg,.branch .facts svg{width:19px;height:19px;flex:none}
.branch .address button{padding:0;color:#67605a;min-height:44px;min-width:44px}
.branch .actions{flex:none;max-width:360px;gap:10px}
.branch .actions>*{min-height:44px;border-radius:12px;font-size:15px}
.branch .actions .primary{background:#cb3d1e}
.branch .actions .primary:hover{background:#a92d14}
.branch #reviews{margin-top:22px;scroll-margin-top:72px}
.branch .heading{margin-bottom:16px;padding-top:24px;border-top:1px solid #e5dfd8}
.branch .heading span,.branch footer{font-size:14px;color:#67605a}
.branch .tiles{grid-template-columns:repeat(3,minmax(0,1fr));gap:20px}
.branch .tiles .clip>a{max-width:none;aspect-ratio:3/4;height:auto}
.branch .play{width:36px;height:36px;bottom:10px;right:10px}
.branch .clip button{display:flex;color:#24201e;min-height:36px;margin-top:4px;overflow-wrap:anywhere;max-width:100%}
.branch .clip small{font-size:13px;color:#645e58}
.branch footer{margin-top:24px;border-top:1px solid #ece5df;padding-top:12px}
.branch footer button{text-decoration:underline;color:inherit;padding:0;flex:none}
@media(max-width:760px){
  .branch main{padding-top:6px}
  .branch h1{font-size:29px;letter-spacing:-.8px}
  .branch .intro,.branch footer{display:block}
  .branch .address{font-size:13px;gap:5px}
  .branch .actions{margin-top:12px;max-width:none}
  .branch .actions>*{flex:1;padding:0 8px;font-size:14px}
  .branch .heading{padding-top:18px;margin-bottom:12px;gap:8px}
  .branch .heading span{font-size:12px}
  .branch .tiles,.branch .tiles:has(.with-cover){gap:14px 12px;grid-template-columns:repeat(2,minmax(0,1fr))}
  .branch .tiles .clip:only-child{grid-column:1/-1;max-width:280px}
}
@media(max-width:360px){
  .gallery:not(.branch) header .logo{display:none}
}
@media(prefers-reduced-motion:reduce){.gallery .sprite{transition:none}}
`;
