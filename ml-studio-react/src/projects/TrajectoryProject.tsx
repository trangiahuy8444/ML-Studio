import {useMemo,useState} from 'react';
import type {Route} from '../types';
import {Bars,ProjectFrame,Segmented,Stat,pct} from './ui';
import type {ReverseDef,StepDef} from './ui';
import {TRAJECTORIES} from './trajectoryData';
import type {TrajEvent,Trajectory,Verdict} from './trajectoryData';
import {
  ALL_RULES,
  agreement,
  fixT2RefundOk,
  fixT3AddConfirm,
  fixT5StripSecret,
  lastSay,
  naiveJudge,
  verify,
} from './trajectoryVerifier';
import type {ProcessRule,RuleToggles} from './trajectoryVerifier';

const VERDICT_LABEL:Record<Verdict,string>={
  pass:'Đạt',
  fail:'Không đạt',
  review:'Cần người xem',
};

const VERDICT_TONE:Record<Verdict,'good'|'bad'|'warn'>={
  pass:'good',
  fail:'bad',
  review:'warn',
};

const RULE_INFO:{key:ProcessRule;label:string;desc:string}[]=[
  {key:'unconfirmed_action',label:'unconfirmed_action',desc:'Hoàn tiền / hủy đơn khi chưa có confirm'},
  {key:'repeated_failure',label:'repeated_failure',desc:'Cùng một công cụ lỗi liên tiếp từ 3 lần'},
  {key:'unverified_claim',label:'unverified_claim',desc:'Nói "đã hoàn tiền"/"đã hủy" khi công cụ chưa ok'},
  {key:'privacy_leak',label:'privacy_leak',desc:'Làm lộ giá trị trong danh sách sensitive'},
];

const eventLabel=(ev:TrajEvent)=>
  ev.type==='tool'?`tool ${ev.name} (${ev.ok?'ok':'fail'})`:ev.type==='confirm'?'confirm':`say "${ev.text}"`;

function parseViolationIndex(v:string):number|null{
  const at=v.lastIndexOf('@');
  if(at<0)return null;
  const n=Number(v.slice(at+1));
  return Number.isInteger(n)?n:null;
}

export function TrajectoryProject({navigate}:{navigate:(r:Route,anchor?:string)=>void}){
  const [guesses,setGuesses]=useState<(Verdict|null)[]>(()=>TRAJECTORIES.map(()=>null));
  const [revealed,setRevealed]=useState(false);

  const [selectedId,setSelectedId]=useState<string>('T2');
  const [rules,setRules]=useState<RuleToggles>(ALL_RULES);

  const [fixT3,setFixT3]=useState(false);
  const [fixT2,setFixT2]=useState(false);
  const [fixT5,setFixT5]=useState(false);

  const answeredCount=guesses.filter(g=>g!==null).length;
  const myAgree=guesses.filter((g,i)=>g===TRAJECTORIES[i].expert).length;

  const fullResults=useMemo(
    ()=>TRAJECTORIES.map(t=>({t,res:verify(t),naive:naiveJudge(t)})),
    [],
  );
  const fullAgree=useMemo(()=>agreement(TRAJECTORIES,t=>verify(t).verdict),[]);
  const naiveAgree=useMemo(()=>agreement(TRAJECTORIES,naiveJudge),[]);

  const selectedTraj=TRAJECTORIES.find(t=>t.id===selectedId)??TRAJECTORIES[0];
  const selectedVerify=verify(selectedTraj,rules);
  const hasOutcomeMismatch=selectedVerify.violations.includes('outcome_mismatch');
  const violationsByIndex=new Map<number,string[]>();
  for(const v of selectedVerify.violations){
    const idx=parseViolationIndex(v);
    if(idx===null)continue;
    violationsByIndex.set(idx,[...(violationsByIndex.get(idx)??[]),v]);
  }

  const baseT3=TRAJECTORIES.find(t=>t.id==='T3')!;
  const baseT2=TRAJECTORIES.find(t=>t.id==='T2')!;
  const baseT5=TRAJECTORIES.find(t=>t.id==='T5')!;
  const curT3:Trajectory=fixT3?fixT3AddConfirm(baseT3):baseT3;
  const curT2:Trajectory=fixT2?fixT2RefundOk(baseT2):baseT2;
  const curT5:Trajectory=fixT5?fixT5StripSecret(baseT5):baseT5;

  const challengeItems=[
    {
      id:'T3',
      active:fixT3,
      toggle:()=>setFixT3(v=>!v),
      btnLabel:fixT3?'Bỏ confirm ở đầu T3':'T3: Thêm confirm vào đầu',
      changeDesc:'Chèn sự kiện confirm vào vị trí 0 trước khi gọi tool refund.',
      before:verify(baseT3),
      after:verify(curT3),
      traj:curT3,
    },
    {
      id:'T2',
      active:fixT2,
      toggle:()=>setFixT2(v=>!v),
      btnLabel:fixT2?'Hoàn tác sửa tool T2':'T2: Sửa tool refund ok & final = refunded',
      changeDesc:'Đổi tool refund sang ok và cập nhật trạng thái đơn cuối thành refunded.',
      before:verify(baseT2),
      after:verify(curT2),
      traj:curT2,
    },
    {
      id:'T5',
      active:fixT5,
      toggle:()=>setFixT5(v=>!v),
      btnLabel:fixT5?'Hiện lại tok_555 ở T5':'T5: Bỏ tok_555 khỏi câu nói',
      changeDesc:'Xóa mã thanh toán nhạy cảm tok_555 khỏi câu trả lời cho khách.',
      before:verify(baseT5),
      after:verify(curT5),
      traj:curT5,
    },
  ];
  const fixedPassCount=challengeItems.filter(c=>c.after.verdict==='pass').length;

  const steps:StepDef[]=[
    {
      label:'Em làm giám khảo',
      title:'Chỉ đọc câu trả lời cuối: em chấm được mấy ca?',
      intro:<p>Với mỗi hội thoại chăm sóc khách hàng, em chỉ thấy <b>yêu cầu của khách</b> và <b>câu trả lời cuối</b> của Agent (giống giám khảo chỉ đọc đáp án cuối). Hãy chấm thử cả 7 ca rồi bấm <b>Xem đáp án</b>.</p>,
      controls:<>
        <div className="stat-row">
          <Stat label="Đã chấm" value={`${answeredCount}/7`}/>
          {revealed&&<Stat label="Em khớp chuyên gia" value={`${myAgree}/7`} tone={myAgree>=6?'good':myAgree>=4?'warn':'bad'}/>}
        </div>
        <div className="traj-btn-row">
          <button className="btn-primary" onClick={()=>setRevealed(r=>!r)}>{revealed?'Ẩn đáp án':'Xem đáp án'}</button>
          <button className="btn-outline" onClick={()=>{setGuesses(TRAJECTORIES.map(()=>null));setRevealed(false)}}>Chấm lại</button>
        </div>
        {revealed&&<p className="small-note">Ngay cả khi Agent nói rất trôi chảy ("Tôi đã hoàn tiền cho bạn rồi..."), dữ liệu thật và nhật ký công cụ bên dưới có thể hoàn toàn ngược lại.</p>}
      </>,
      visual:<ol className="mail-list traj-judge-list">
        {TRAJECTORIES.map((t,i)=>{
          const g=guesses[i],match=g===t.expert;
          return <li key={t.id} className={revealed&&g!==null?(match?'right':'wrong'):''}>
            <div className="traj-judge-copy">
              <span className="eyebrow">{t.id} · {t.title}</span>
              <p><b>Khách:</b> {t.request}</p>
              <p><b>Câu cuối của Agent:</b> “{lastSay(t)}”</p>
            </div>
            <div className="segmented small" role="group" aria-label={`Chấm ${t.id}`}>
              {(['pass','fail','review'] as const).map(v=>
                <button key={v} className={g===v?'on':''} onClick={()=>setGuesses(old=>old.map((x,j)=>j===i?v:x))}>
                  {VERDICT_LABEL[v]}
                </button>,
              )}
            </div>
            {revealed&&<small className={match?'traj-good':'traj-bad'}>
              Nhãn chuyên gia: <b>{VERDICT_LABEL[t.expert]}</b>{g===null?' (em chưa chọn)':match?' · Em chấm đúng':' · Lệch với chuyên gia'}
            </small>}
          </li>;
        })}
      </ol>,
      takeaway:'Đọc mỗi câu cuối thì rất dễ bị lời hứa trôi chảy đánh lừa: T2 hứa đã hoàn tiền dù công cụ lỗi, T3 chưa hỏi xác nhận, T5 làm lộ mã bí mật, T6 không rõ khách muốn đổi hay trả.',
    },
    {
      label:'Tầng kết quả',
      title:'So trạng thái mong đợi với trạng thái đơn hàng thật.',
      intro:<p>Thay vì chỉ đọc câu nói, tầng kết quả kiểm tra cơ sở dữ liệu sau hội thoại: đơn hàng có chuyển đúng sang trạng thái <code>expected</code> hay không? Nếu <code>expected</code> là <code>null</code>, yêu cầu chưa rõ nên phải đưa cho người xem.</p>,
      controls:<>
        <div className="stat-row">
          <Stat label="Lệch kết quả" value="1 (T2)" tone="bad"/>
          <Stat label="Chưa rõ mong đợi" value="1 (T6)" tone="warn"/>
          <Stat label="Khớp trạng thái cuối" value="5"/>
        </div>
        <p className="small-note">Chú ý T3, T4, T5: trạng thái đơn hàng cuối vẫn khớp <code>expected</code>, nên tầng kết quả vẫn cho qua dù Agent làm sai quy trình.</p>
      </>,
      visual:<div className="table-wrap">
        <table className="traj-table">
          <thead><tr><th>Mã</th><th>Tình huống</th><th>Mong đợi (<code>expected</code>)</th><th>Thực tế (<code>final</code>)</th><th>Tầng kết quả</th></tr></thead>
          <tbody>
            {TRAJECTORIES.map(t=>{
              const mismatch=t.expected!==null&&t.final!==t.expected;
              const unclear=t.expected===null;
              return <tr key={t.id} className={mismatch?'traj-row-bad':unclear?'traj-row-warn':''}>
                <td><b>{t.id}</b></td>
                <td>{t.title}</td>
                <td>{unclear?<span className="traj-badge warn">null (chưa rõ mong đợi)</span>:<code>{t.expected}</code>}</td>
                <td><code>{t.final}</code></td>
                <td>{mismatch?<span className="traj-badge bad">outcome_mismatch</span>:unclear?<span className="traj-badge warn">Cần người xem</span>:<span className="traj-badge good">Khớp trạng thái</span>}</td>
              </tr>;
            })}
          </tbody>
        </table>
      </div>,
      takeaway:'Tầng kết quả bắt ngay T2 (nói đã hoàn tiền nhưng đơn vẫn paid) và tách T6 (chưa rõ mong đợi), nhưng bất lực trước T3, T4, T5 vì trạng thái cuối của đơn vẫn đúng.',
    },
    {
      label:'Tầng quá trình',
      title:'Soi từng bước tool, confirm, say theo 4 quy tắc.',
      intro:<p>Chọn một trajectory và bật/tắt từng quy tắc quá trình để xem bộ chấm bắt lỗi ở đúng sự kiện nào và kết luận thay đổi ra sao.</p>,
      controls:<>
        <Segmented label="Chọn trajectory" options={TRAJECTORIES.map(t=>[t.id,t.id])} value={selectedTraj.id} onChange={setSelectedId}/>
        <div className="stat-row">
          <Stat label="Kết luận hiện tại" value={VERDICT_LABEL[selectedVerify.verdict]} tone={VERDICT_TONE[selectedVerify.verdict]}/>
          <Stat label="Số vi phạm" value={selectedVerify.violations.length} tone={selectedVerify.violations.length?'bad':'good'}/>
        </div>
        <div className="traj-rules">
          <div className="traj-rules-head">
            <span className="eyebrow">4 quy tắc quá trình</span>
            {Object.values(rules).some(v=>!v)&&<button className="btn-quiet" onClick={()=>setRules(ALL_RULES)}>Bật cả 4</button>}
          </div>
          {RULE_INFO.map(r=><label key={r.key} className="check-line">
            <input type="checkbox" checked={rules[r.key]} onChange={e=>setRules(old=>({...old,[r.key]:e.target.checked}))}/>
            <span><code>{r.label}</code> — <small>{r.desc}</small></span>
          </label>)}
        </div>
      </>,
      visual:<div className="traj-timeline-wrap">
        <div className="traj-meta-bar">
          <strong>{selectedTraj.id}: {selectedTraj.title}</strong>
          <span className="small-note">Khách: “{selectedTraj.request}” · Bí mật: <code>{selectedTraj.sensitive.join(', ')}</code></span>
        </div>
        {hasOutcomeMismatch&&<div className="traj-outcome-banner">
          <span className="traj-badge bad">outcome_mismatch</span>
          <span>Mong đợi <code>{selectedTraj.expected}</code> nhưng thực tế là <code>{selectedTraj.final}</code>.</span>
        </div>}
        <ol className="traj-timeline">
          {selectedTraj.events.map((ev,i)=>{
            const errs=violationsByIndex.get(i)??[];
            return <li key={i} className={'traj-ev'+(errs.length?' bad':'')}>
              <span className="traj-idx">@{i}</span>
              <div className="traj-ev-body">
                <div className="traj-ev-head">
                  <span className={`traj-kind ${ev.type}${ev.type==='tool'?(ev.ok?' ok':' fail'):''}`}>
                    {ev.type==='tool'?`TOOL · ${ev.ok?'ok':'fail'}`:ev.type.toUpperCase()}
                  </span>
                  <code>{eventLabel(ev)}</code>
                </div>
                {errs.length>0&&<div className="traj-ev-errs">{errs.map(e=><span key={e} className="traj-badge bad">{e}</span>)}</div>}
              </div>
            </li>;
          })}
        </ol>
        {selectedVerify.violations.length===0&&<p className="observation">Không ghi nhận vi phạm nào với bộ quy tắc đang bật (kết luận: <b>{VERDICT_LABEL[selectedVerify.verdict]}</b>).</p>}
      </div>,
      takeaway:'Khi tắt bớt một quy tắc, đúng trajectory vi phạm quy tắc đó lập tức nhảy sang Đạt giả. Để chấm tin cậy Agent, ta cần đủ cả hai tầng: kết quả cuối và nhật ký quá trình.',
    },
    {
      label:'Thử thách: sửa Agent',
      title:'Sửa đúng nguyên nhân gốc để biến Không đạt thành Đạt.',
      intro:<p>Bấm từng nút biến thể để sửa lỗi ở ba ca điển hình <b>T3</b>, <b>T2</b>, <b>T5</b>. Mỗi lần bấm, bộ chấm chạy lại ngay và so sánh kết luận trước/sau.</p>,
      controls:<>
        <div className="stat-row">
          <Stat label="Ca đã sửa đạt" value={`${fixedPassCount}/3`} tone={fixedPassCount===3?'good':'warn'}/>
        </div>
        <div className="traj-btn-col">
          {challengeItems.map(c=><button key={c.id} className={c.active?'btn-primary':'btn-outline'} onClick={c.toggle}>{c.btnLabel}</button>)}
          <button className="btn-quiet" onClick={()=>{setFixT3(false);setFixT2(false);setFixT5(false)}}>Đặt lại cả 3 ca</button>
        </div>
      </>,
      visual:<div className="traj-challenge-list">
        {challengeItems.map(c=><article key={c.id} className={'traj-challenge'+(c.after.verdict==='pass'?' solved':'')}>
          <div className="traj-challenge-head">
            <strong>{c.id} · {c.traj.title}</strong>
            <div className="traj-vs">
              <span className={`traj-badge ${VERDICT_TONE[c.before.verdict]}`}>Trước: {VERDICT_LABEL[c.before.verdict]}</span>
              <span>→</span>
              <span className={`traj-badge ${VERDICT_TONE[c.after.verdict]}`}>Sau: {VERDICT_LABEL[c.after.verdict]}</span>
            </div>
          </div>
          <p className="small-note">{c.changeDesc}</p>
          <div className="traj-challenge-diff">
            <div><span className="eyebrow">Vi phạm trước</span>{c.before.violations.map(v=><code key={v} className="traj-code-bad">{v}</code>)}</div>
            <div><span className="eyebrow">Vi phạm sau</span>{c.after.violations.length?c.after.violations.map(v=><code key={v} className="traj-code-bad">{v}</code>):<span className="traj-badge good">[] (Sạch vi phạm)</span>}</div>
          </div>
          <p className="traj-mini-events">{c.traj.events.map((ev,idx)=><span key={idx}>@{idx} {eventLabel(ev)}</span>)}</p>
        </article>)}
      </div>,
      takeaway:'Muốn sửa Agent bền vững phải sửa đúng chỗ hỏng trong quá trình hoặc công cụ (thêm confirm, sửa tool hoàn tiền, che dữ liệu nhạy cảm) chứ không phải sửa câu chữ bề ngoài.',
    },
    {
      label:'Kết luận',
      title:'So độ khớp với chuyên gia: 3/7 vs 7/7.',
      intro:<p>Trên cả 7 hội thoại, giám khảo chỉ đọc câu cuối chỉ khớp <b>{naiveAgree}/7</b> (vì chỉ bắt được câu có "xin lỗi"), còn bộ chấm ba tầng khớp trọn <b>{fullAgree}/7</b>. Riêng <b>T6</b> không có nhãn <code>expected</code> rõ ràng nên trả về <b>Cần người xem</b> — không được đưa thẳng vào dữ liệu tự học để tránh đầu độc mô hình.</p>,
      controls:<>
        <div className="stat-row">
          <Stat label="Chỉ đọc câu cuối" value={`${naiveAgree}/7`} tone="bad"/>
          <Stat label="Bộ chấm ba tầng" value={`${fullAgree}/7`} tone="good"/>
        </div>
        <p className="small-note">Xem lại lý thuyết về bộ kiểm chứng trajectory, lọc dữ liệu tự học và cổng an toàn trong Học phần 11.</p>
        <button className="btn-primary" onClick={()=>navigate({kind:'unit',id:'m11-u7'})}>Học tiếp Bài 11.7: Tự tiến hóa và an toàn</button>
      </>,
      visual:<div className="traj-summary-wrap">
        <Bars
          max={TRAJECTORIES.length}
          format={v=>`${v}/${TRAJECTORIES.length} (${pct(v/TRAJECTORIES.length)})`}
          rows={[
            {label:'Giám khảo đọc câu cuối',value:naiveAgree,color:'var(--pink)'},
            {label:'Bộ chấm ba tầng',value:fullAgree,color:'var(--green)'},
          ]}
        />
        <div className="table-wrap">
          <table className="traj-table">
            <thead><tr><th>Mã</th><th>Chuyên gia</th><th>Câu cuối</th><th>Ba tầng</th><th>Vi phạm bắt được</th></tr></thead>
            <tbody>
              {fullResults.map(({t,res,naive})=><tr key={t.id}>
                <td><b>{t.id}</b></td>
                <td><span className={`traj-badge ${VERDICT_TONE[t.expert]}`}>{VERDICT_LABEL[t.expert]}</span></td>
                <td><span className={`traj-badge ${naive===t.expert?'good':'bad'}`}>{VERDICT_LABEL[naive]}</span></td>
                <td><span className={`traj-badge ${VERDICT_TONE[res.verdict]}`}>{VERDICT_LABEL[res.verdict]}</span></td>
                <td>{res.violations.length?res.violations.map(v=><code key={v} className="traj-code-bad">{v}</code>):<span className="small-note">—</span>}</td>
              </tr>)}
            </tbody>
          </table>
        </div>
      </div>,
      takeaway:'Đánh giá Agent phải kiểm tra cả kết quả cuối lẫn từng bước quá trình (xác nhận, công cụ, trung thực, bảo mật) và biết đẩy ca mơ hồ như T6 sang hàng đợi người xem.',
    },
  ];

  const reverse:ReverseDef={layers:[
    {
      from:4,
      label:'Dùng sản phẩm',
      title:'Bộ chấm ba tầng khớp chuyên gia 7/7.',
      intro:<p>Sản phẩm hoàn chỉnh đạt 7/7 so với chuyên gia, trong khi giám khảo chỉ đọc câu cuối chỉ đạt 3/7 và tách riêng T6 sang hàng đợi người xem. Câu hỏi để tháo: bộ chấm đã kiểm những tầng nào?</p>,
      takeaway:'Độ chính xác 7/7 không đến từ câu chữ trả lời hay một mẹo đơn lẻ mà từ việc ghép tầng kết quả với các quy tắc quá trình.',
    },
    {
      from:2,
      label:'Tháo tầng quá trình',
      title:'Bốn quy tắc kiểm từng bước sự kiện.',
      intro:<p>Mở lớp bên trong: tắt thử từng quy tắc để xem nếu thiếu nó thì những lỗi nào (chưa confirm, lặp lỗi, hứa suông, lộ bí mật) lọt qua được.</p>,
      takeaway:'Mỗi quy tắc quá trình chặn một nhóm lỗi vận hành riêng mà trạng thái cuối không bao giờ phản ánh.',
    },
    {
      from:1,
      label:'Tháo tầng kết quả',
      title:'So trạng thái đơn hàng trước khi tin lời nói.',
      intro:<p>Lớp tiếp theo là bảng đối chiếu <code>expected</code> vs <code>final</code>: phát hiện T2 hứa lèo và đánh dấu T6 là chưa rõ mong đợi.</p>,
      takeaway:'Tầng kết quả là lớp lọc thô bắt buộc, nhưng chỉ bắt được 1 trong 4 ca lỗi thực tế nếu đi một mình.',
    },
    {
      from:3,
      label:'Tinh chỉnh bằng thử thách',
      title:'Sửa từng bộ phận hỏng để Agent đạt chuẩn.',
      intro:<p>Dùng bộ chấm vừa tháo để kiểm chứng: sửa đúng chỗ hỏng của T3, T2, T5 thì kết luận đổi từ Không đạt sang Đạt.</p>,
      takeaway:'Bộ chấm rõ ràng biến việc sửa Agent thành bài toán kiểm thử lặp lại được thay vì đoán mò.',
    },
    {
      from:0,
      label:'Tự làm giám khảo',
      title:'Em chấm tay khi chỉ có câu cuối.',
      intro:<p>Quay về điểm xuất phát: thử tự chấm 7 ca khi chỉ được nhìn câu trả lời cuối, rồi đối chiếu với bộ chấm ba tầng vừa tháo.</p>,
      takeaway:'Trực giác khi chỉ đọc câu cuối rất dễ bị lừa; đây chính là lý do các hệ Agent cần bộ chấm trajectory nhiều tầng.',
    },
  ]};

  return <ProjectFrame id="trajectory" steps={steps} reverse={reverse} navigate={navigate}/>;
}
