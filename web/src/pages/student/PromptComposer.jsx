import React from 'react';
import { ChevronRight, Mic, Sparkles, X } from 'lucide-react';
import { Spinner } from '../../components/ui.jsx';

// 学生端的第一步输入区。业务状态由 StudentApp 持有，这里只负责输入和反馈。
export default function PromptComposer({ prompt, setPrompt, listening, interim, toggleVoice, busy, onNext, online }) {
  return (
    <div className={`s-prompt-box ${listening ? 'listening' : ''}`}>
      <textarea
        id="s-prompt-input"
        className="s-prompt-input"
        rows={3}
        value={prompt}
        onChange={(e) => setPrompt(e.target.value.slice(0, 140))}
        placeholder="例如：一辆红色的小汽车，圆圆的，有四个轮子，还要一个大尾翼"
        disabled={listening}
        maxLength={140}
      />
      <div className="s-prompt-foot">
        <span className="s-prompt-count">{prompt.length}/140</span>
        <div className="hstack g8">
          {(prompt || listening) && !listening && <button type="button" className="btn ghost sm" onClick={() => setPrompt('')}><X size={14} /> 清空</button>}
          <button type="button" className={`s-mic-btn ${listening ? 'on' : ''}`} onClick={toggleVoice} title="点击说话（语音转文字）">
            {listening ? <span className="s-voice-bars"><i /><i /><i /><i /></span> : <Mic size={18} />}
            <span>{listening ? '正在听…点一下结束' : '点我说话'}</span>
          </button>
        </div>
      </div>
      {listening && <div className="s-interim">{interim ? `“${interim}”` : '请说出你的想法，比如：一辆红色的小汽车…'}</div>}
      <div className="s-say-actions">
        <button type="button" className="btn primary lg s-next-btn" onClick={onNext} disabled={busy || !prompt.trim() || !online}>
          {busy ? <Spinner light size={17} /> : <Sparkles size={17} />} 下一步：让系统复述确认 <ChevronRight size={17} />
        </button>
        <span className="hint">{online ? '按 Enter 也可以（在输入框外点这个按钮）' : '当前离线：草稿已存在本机，联网后再继续'}</span>
      </div>
    </div>
  );
}




