export const galleryCss=`
.rm.gallery{background:#fffaf5;color:#401e12;--coral:#c33d17;overflow-wrap:anywhere}
.gallery main,.gallery header>div{width:92%}
.gallery header>div{padding:3px 0}
.gallery header button{padding:0}
.gallery .links{margin-right:auto;gap:2vw;padding-left:2vw}
.gallery .links button{color:inherit;font-weight:700;font-size:17px;padding:0 10px}
.gallery main{padding-top:16px}
.gallery .primary{background:linear-gradient(120deg,#f65523,#da3910);font-weight:700}
.gallery .outline{border-color:#ed906a;background:#fffdf9}
.gallery h2{font-size:clamp(21px,2vw,30px)}
.gallery h1{font-size:clamp(28px,3vw,46px);line-height:1.16;margin:6px 0}
.gallery .bento{display:grid;grid-template-columns:minmax(0,1.55fr) minmax(340px,1fr);gap:16px}
.gallery .panel,.gallery .lead{border-radius:22px;background:linear-gradient(110deg,#fff1df,#ffecd8);overflow:hidden}
.gallery .lead{display:flex;flex-direction:column}
.gallery .panel{padding:clamp(16px,1.6vw,32px);display:flex;flex-direction:column;gap:12px}
.gallery .hero{position:relative;isolation:isolate;display:flex;align-items:flex-end;min-height:clamp(280px,22vw,460px);flex:1;color:white;padding:clamp(20px,2.2vw,40px);border-radius:20px;overflow:hidden;text-shadow:0 2px 8px #260d00a6}
.gallery .hero>.frame,.gallery .hero:after{position:absolute;inset:0;z-index:-2}
.gallery .hero:after{content:'';z-index:-1;background:linear-gradient(20deg,#210b00ee,transparent 72%),linear-gradient(90deg,#2d13044d,transparent)}
.gallery .hero a{background:#24160f70;border:1px solid #ffffffab;color:white;padding:6px 14px;border-radius:24px}
.gallery .hero a:hover{background:#351708}
.gallery .frame{display:grid;position:relative;place-items:center;overflow:hidden;container-type:size;background:#ffdfba}
.gallery .photo{object-fit:cover;width:100%;height:100%;position:absolute;inset:0}
.gallery .sprite{position:absolute;width:max(102cqw,204cqh);aspect-ratio:2;transition:transform .35s}
.gallery .credit{position:absolute;top:9px;right:10px;color:#fff;background:#26130596;font-size:11px;padding:2px 7px;border-radius:10px;font-weight:400}
.gallery .avatar{display:grid;place-items:center;background:#ffd7ad;color:#693116;width:58px;height:58px;position:relative;border-radius:50%;border:3px solid white;overflow:hidden;font-size:24px;font-weight:bold;text-shadow:none}
.gallery .rail{padding:10px 1.6vw}
.gallery .rail button:not(.primary){color:inherit;font-weight:bold}
.gallery .tiles{display:grid;gap:16px;grid-template-columns:repeat(auto-fit,minmax(min(100%,max(202px,calc((100% - 64px) / 5))),1fr))}
.gallery .tiles>*{min-width:0}
.gallery .clip>a,.gallery .card>.frame{display:grid;position:relative;padding:0;width:100%;height:clamp(144px,11vw,225px);border-radius:18px;overflow:hidden}
.gallery .clip>a{grid-template-columns:100%;grid-template-rows:100%;justify-items:center}
.gallery .clip .frame{width:100%;height:100%}
.gallery .play{position:absolute;display:grid;place-items:center;background:#301600a8;border:1px solid #ffffff77;width:46px;height:46px;color:white;border-radius:50%}
.gallery .clip button{padding:0;font-weight:700;font-size:17px;color:inherit;text-align:left}
.gallery .clip svg{flex:none}
.gallery .card{padding:0;border:none;border-radius:18px;background:none;box-shadow:none;gap:4px}
.gallery .card h3{margin-top:6px;font-size:19px}
.gallery .card:hover h3,.gallery .clip button:hover{color:var(--coral)}
.gallery .card:hover .sprite,.gallery .clip a:hover .sprite{transform:scale(1.06)}
.gallery .tabs .active{background:none;border-bottom:3px solid #fa542b;border-radius:0}
.gallery .tabs{padding:0;scroll-margin-top:64px}
.gallery section{margin-top:16px}
.gallery section>.row:first-child{margin-bottom:8px}
.gallery .ideas{gap:0;padding-block:8px}
.gallery .ideas button{flex:1;border-bottom:1px dashed #d6bda6;border-radius:0;color:inherit;text-align:left;font-size:clamp(16px,1.4vw,24px);font-weight:700;padding:2px 0;gap:4%}
.gallery .ideas button:last-child{border:0}
.gallery .ideas span{flex:1}
.gallery .ideas small{display:block}
.gallery .details>div:not(.row){display:flex;align-items:center;gap:10px}
.gallery .details svg{flex:none}
.gallery .details>div>span{flex:1}
.gallery .details strong,.gallery b[data-value=yes]{color:#246335}
.gallery .details .features{border-block:1px dashed #d6bda6;padding:16px 0;font-size:13px;text-align:center}
.gallery .features span{display:grid;justify-items:center;gap:5px}
.gallery .features b{color:#786054}
.gallery .features b[data-value=no]{color:#9b3920}
.gallery .details .row{margin-top:auto}
.gallery .details .row>*{flex:auto}
.gallery .rail .faces{width:auto;gap:0;margin-left:8px}
.gallery .faces .avatar{width:44px;height:44px;margin-left:-8px;border:2px solid white;background:#ffd7ad;font-size:18px}
.gallery .faces .avatar:nth-child(even){background:#d3e5b9}
.gallery .chip{background:#fffaf1}
.gallery .grid .card:only-child{max-width:520px}
@media(max-width:940px){.gallery .bento{grid-template-columns:100%}.gallery .rail{padding:12px}}
@media(max-width:760px){
.gallery .tiles{grid-template-columns:100%}
.gallery .hero{min-height:255px}
.gallery .clip>a,.gallery .card>.frame{height:46vw}
.gallery header>div{gap:0}
.gallery .rail .primary{width:100%}
.gallery .rail button:not(.primary){padding:1px;font-size:13px}
.gallery .rail>.row{justify-content:space-between;width:100%}
.gallery .avatar{height:44px;width:44px}
}
@media(prefers-reduced-motion:reduce){.gallery .sprite{transition:none}}
`;
