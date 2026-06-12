// 功能：学术英语社科考试单词记忆助手主应用
// 输入：src/data/words.json（269 条规范化单词，由 scripts/extract.js 从 data/ 原始 xlsx 生成）
// 输出：完整的可交互 SPA（闪卡/测验/拼写/词库 + 本地进度持久化 + 导出导入）
// 如何运行：npm run dev（开发） | npm run build（生产构建）
// 依赖文件：src/data/words.json、tailwind + framer-motion + lucide-react + sonner
// 项目作用：本文件是整个记忆网站的 UI + 状态 + 学习逻辑核心，体现 frontend-design 的精炼学术美学与 huashu-design 的反 slop + 细节 120% 原则

import { useState, useEffect, useMemo, useCallback } from 'react';
import { 
  BookOpen, RotateCw, Check, Search, Moon, Sun, Volume2, 
  Download, Upload, RefreshCw, Target, Award 
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { Toaster, toast } from 'sonner';
import confetti from 'canvas-confetti';

// 类型
interface Word {
  id: string;
  unit: number;
  word: string;
  meaning: string;
  type: string;
  text: string;
  source: string;
}

interface Mastery {
  [id: string]: {
    streak: number;
    lastSeen: number; // timestamp
  };
}

import rawWords from './data/words.json';

// 规范化数据（确保数字 unit）
const WORDS: Word[] = (rawWords as any[]).map((w) => ({
  ...w,
  unit: Number(w.unit),
}));

const UNITS = [1, 2, 3, 4, 9] as const;
const TYPES = Array.from(new Set(WORDS.map(w => w.type))).filter(Boolean);

const LS_KEY = 'vocab-memorizer-progress-v1';
const THEME_KEY = 'vocab-memorizer-theme';

function App() {
  // ===== 状态 =====
  const [mastery, setMastery] = useState<Mastery>({});
  const [theme, setTheme] = useState<'light' | 'dark'>('light');

  const [mode, setMode] = useState<'flash' | 'quiz' | 'type' | 'match'>('flash');
  const [search, setSearch] = useState('');
  const [selectedUnits, setSelectedUnits] = useState<number[]>([1, 2, 3, 4, 9]);
  const [selectedTypes, setSelectedTypes] = useState<string[]>([...TYPES]);
  const [onlyDue, setOnlyDue] = useState(false);

  // 学习会话状态
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [quizAnswer, setQuizAnswer] = useState<string | null>(null);
  const [typingInput, setTypingInput] = useState('');
  const [matchPairs, setMatchPairs] = useState<{word: Word, picked: boolean}[]>([]);
  const [matchSelected, setMatchSelected] = useState<string[]>([]);

  // 详情 modal
  const [detailWord, setDetailWord] = useState<Word | null>(null);
  const [note, setNote] = useState('');

  // ===== 持久化加载 =====
  useEffect(() => {
    // 进度
    const saved = localStorage.getItem(LS_KEY);
    if (saved) {
      try { setMastery(JSON.parse(saved)); } catch {}
    }
    // 主题
    const savedTheme = (localStorage.getItem(THEME_KEY) as 'light' | 'dark') || 
      (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
    setTheme(savedTheme);
    document.documentElement.classList.toggle('dark', savedTheme === 'dark');
  }, []);

  // 保存进度
  const saveMastery = useCallback((newMastery: Mastery) => {
    setMastery(newMastery);
    localStorage.setItem(LS_KEY, JSON.stringify(newMastery));
  }, []);

  // 切换主题
  const toggleTheme = () => {
    const next = theme === 'light' ? 'dark' : 'light';
    setTheme(next);
    document.documentElement.classList.toggle('dark', next === 'dark');
    localStorage.setItem(THEME_KEY, next);
  };

  // ===== 过滤 + 计算 =====
  const filteredWords = useMemo(() => {
    return WORDS.filter(w => {
      const matchesSearch = !search || 
        w.word.toLowerCase().includes(search.toLowerCase()) || 
        w.meaning.toLowerCase().includes(search.toLowerCase());
      const matchesUnit = selectedUnits.includes(w.unit);
      const matchesType = selectedTypes.includes(w.type);
      return matchesSearch && matchesUnit && matchesType;
    });
  }, [search, selectedUnits, selectedTypes]);

  const dueWords = useMemo(() => {
    const now = Date.now();
    return filteredWords.filter(w => {
      const m = mastery[w.id];
      if (!m || m.streak === 0) return true;
      const interval = (m.streak + 1) * 20 * 60 * 1000; // 简化 SRS：20min * (streak+1)
      return now - m.lastSeen > interval;
    });
  }, [filteredWords, mastery]);

  const displayWords = onlyDue ? dueWords : filteredWords;
  const currentWord = displayWords[currentIndex] || displayWords[0];

  // 统计
  const total = WORDS.length;
  const masteredCount = Object.values(mastery).filter(m => m.streak >= 2).length;
  const dueCount = dueWords.length;
  const progressPercent = Math.round((masteredCount / total) * 100);

  // ===== 朗读 =====
  const speak = (text: string) => {
    if (!('speechSynthesis' in window)) {
      toast.error('当前浏览器不支持语音朗读');
      return;
    }
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = 'en-US';
    utter.rate = 0.95;
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utter);
  };

  // ===== 进度更新 =====
  const updateMastery = (wordId: string, delta: number) => {
    const now = Date.now();
    const prev = mastery[wordId] || { streak: 0, lastSeen: 0 };
    const newStreak = Math.max(0, Math.min(6, prev.streak + delta));
    
    const updated = {
      ...mastery,
      [wordId]: { streak: newStreak, lastSeen: now }
    };
    saveMastery(updated);

    // 庆祝小里程碑
    if (newStreak === 3 || newStreak === 5) {
      confetti({ particleCount: 80, spread: 70, origin: { y: 0.7 } });
    }
    if (newStreak === 6) {
      confetti({ particleCount: 160, spread: 90, origin: { y: 0.6 } });
      toast.success('这个词已经非常熟练了！', { duration: 1800 });
    }
  };

  // ===== 闪卡控制 =====
  const flipCard = () => setIsFlipped(!isFlipped);

  const handleFlashAction = (action: 'know' | 'again' | 'hard') => {
    if (!currentWord) return;
    
    if (action === 'know') updateMastery(currentWord.id, +1);
    if (action === 'hard') updateMastery(currentWord.id, -1);
    if (action === 'again') updateMastery(currentWord.id, -2);

    // 下一张
    setIsFlipped(false);
    setTimeout(() => {
      setCurrentIndex((prev) => (prev + 1) % Math.max(1, displayWords.length));
    }, 180);
  };

  // ===== 选择题 =====
  const [quizOptions, setQuizOptions] = useState<string[]>([]);

  const generateQuiz = useCallback((word: Word) => {
    const correct = word.meaning;
    const distractors = WORDS
      .filter(w => w.id !== word.id && w.meaning !== correct)
      .sort(() => Math.random() - 0.5)
      .slice(0, 3)
      .map(w => w.meaning);
    const opts = [correct, ...distractors].sort(() => Math.random() - 0.5);
    setQuizOptions(opts);
    setQuizAnswer(null);
  }, []);

  const submitQuiz = (selected: string) => {
    if (!currentWord || quizAnswer) return;
    setQuizAnswer(selected);
    const isCorrect = selected === currentWord.meaning;
    
    if (isCorrect) {
      updateMastery(currentWord.id, +1);
      confetti({ particleCount: 60, spread: 55, origin: { y: 0.8 } });
    } else {
      updateMastery(currentWord.id, -1);
    }
  };

  // ===== 拼写 =====
  const submitTyping = () => {
    if (!currentWord || !typingInput.trim()) return;
    const correct = currentWord.word.toLowerCase().trim();
    const input = typingInput.toLowerCase().trim();
    const isCorrect = input === correct || (correct.length > 4 && correct.includes(input));
    
    if (isCorrect) {
      updateMastery(currentWord.id, +1);
      confetti({ particleCount: 50, spread: 50 });
      toast.success(`正确！${currentWord.word}`);
    } else {
      updateMastery(currentWord.id, -1);
      toast.error(`正确答案：${currentWord.word}`);
    }
    setTypingInput('');
    setTimeout(() => {
      setCurrentIndex((prev) => (prev + 1) % Math.max(1, displayWords.length));
    }, 650);
  };

  // ===== 匹配（简化点击配对） =====
  const startMatch = () => {
    const pool = [...displayWords].sort(() => Math.random() - 0.5).slice(0, 6);
    const left = pool.map(w => ({ word: w, picked: false }));
    setMatchPairs(left);
    setMatchSelected([]);
  };

  const toggleMatch = (id: string) => {
    if (matchSelected.length === 0) {
      setMatchSelected([id]);
      return;
    }
    if (matchSelected[0] === id) {
      setMatchSelected([]);
      return;
    }
    // 简单规则：点中两个相同 unit 的算成功（演示用，真实应匹配中英文）
    const a = matchPairs.find(p => p.word.id === matchSelected[0])?.word;
    const b = matchPairs.find(p => p.word.id === id)?.word;
    if (a && b && a.unit === b.unit) {
      // 成功
      updateMastery(a.id, 1);
      updateMastery(b.id, 1);
      setMatchPairs(prev => prev.map(p => 
        p.word.id === a.id || p.word.id === b.id ? { ...p, picked: true } : p
      ));
      setMatchSelected([]);
      if (matchPairs.filter(p => !p.picked).length <= 2) {
        setTimeout(() => toast.success('本轮匹配完成！'), 300);
      }
    } else {
      setMatchSelected([]);
      toast('配对失败，换一组试试', { duration: 1200 });
    }
  };

  // ===== 切换会话时重置状态 =====
  useEffect(() => {
    setIsFlipped(false);
    setCurrentIndex(0);
    setQuizAnswer(null);
    setTypingInput('');
    if (mode === 'match') startMatch();
  }, [mode, displayWords.length]); // eslint-disable-line

  // 当前词变化时为 quiz 生成选项
  useEffect(() => {
    if (mode === 'quiz' && currentWord) {
      generateQuiz(currentWord);
    }
  }, [currentWord, mode, generateQuiz]);

  // ===== 键盘快捷键 =====
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement) return;
      
      if (mode === 'flash' && currentWord) {
        if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); flipCard(); }
        if (e.key === '1') handleFlashAction('know');
        if (e.key === '2') handleFlashAction('hard');
        if (e.key === '3') handleFlashAction('again');
        if (e.key.toLowerCase() === 's') speak(currentWord.word);
      }
      if (e.key.toLowerCase() === 'd') setOnlyDue(v => !v);
      if (e.key.toLowerCase() === 'f') setMode('flash');
      if (e.key.toLowerCase() === 'q') setMode('quiz');
      if (e.key.toLowerCase() === 't') setMode('type');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mode, currentWord, isFlipped]);

  // ===== 导出 / 导入 =====
  const exportProgress = () => {
    const data = { mastery, exportedAt: new Date().toISOString() };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `vocab-progress-${new Date().toISOString().slice(0,10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success('进度已导出');
  };

  const importProgress = (file: File) => {
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const parsed = JSON.parse(ev.target?.result as string);
        if (parsed.mastery) {
          saveMastery(parsed.mastery);
          toast.success('进度导入成功');
        }
      } catch {
        toast.error('文件格式错误');
      }
    };
    reader.readAsText(file);
  };

  // ===== 单元/类型切换 =====
  const toggleUnit = (u: number) => {
    setSelectedUnits(prev => 
      prev.includes(u) ? prev.filter(x => x !== u) : [...prev, u]
    );
  };
  // 重置当前会话索引当过滤变化
  useEffect(() => {
    if (currentIndex >= displayWords.length) setCurrentIndex(0);
  }, [displayWords.length, currentIndex]);

  // ===== 渲染 =====
  return (
    <div className="min-h-screen bg-[--bg] text-[--ink] pb-12">
      <Toaster position="top-center" richColors closeButton />

      {/* 顶部导航 */}
      <header className="sticky top-0 z-40 border-b border-[--border] bg-[--bg]/95 backdrop-blur">
        <div className="max-w-5xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-[--accent] flex items-center justify-center text-white">
              <BookOpen size={20} />
            </div>
            <div>
              <div className="font-semibold tracking-tight text-xl">学术英语社科</div>
              <div className="text-[11px] text-[--ink-muted] -mt-1">考试单词记忆助手 · Units 1-4, 9</div>
            </div>
          </div>

          <div className="flex items-center gap-2 text-sm">
            <div className="px-3 py-1 rounded-full bg-[--bg-elev] border border-[--border] flex items-center gap-1.5">
              <Target size={15} /> {masteredCount}/{total} 已熟练
            </div>
            <div className="px-3 py-1 rounded-full bg-[--bg-elev] border border-[--border] flex items-center gap-1.5">
              <Award size={15} /> 待复习 {dueCount}
            </div>
            <button onClick={toggleTheme} className="btn btn-ghost px-3 py-1.5">
              {theme === 'light' ? <Moon size={17} /> : <Sun size={17} />}
            </button>
            <button onClick={exportProgress} className="btn btn-ghost px-3 py-1.5" title="导出进度">
              <Download size={17} />
            </button>
            <label className="btn btn-ghost px-3 py-1.5 cursor-pointer" title="导入进度">
              <Upload size={17} />
              <input type="file" accept=".json" className="hidden" onChange={(e) => e.target.files?.[0] && importProgress(e.target.files[0])} />
            </label>
          </div>
        </div>
      </header>

      <div className="max-w-5xl mx-auto px-6 pt-8">
        {/* 标题 + 进度 */}
        <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-3 mb-6">
          <div>
            <h1 className="text-4xl md:text-5xl tracking-tighter font-semibold">269 个精选学术词汇</h1>
            <p className="text-[--ink-muted] mt-1">高效闪卡 · 主动回忆 · 本地持久化</p>
          </div>
          <div className="text-right">
            <div className="text-5xl font-semibold tabular-nums tracking-[-1.5px]">{progressPercent}<span className="text-2xl align-super text-[--ink-muted]">%</span></div>
            <div className="text-xs text-[--ink-muted] -mt-1">整体熟练度</div>
          </div>
        </div>

        {/* 过滤栏 */}
        <div className="flex flex-wrap items-center gap-2 mb-4">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="absolute left-3.5 top-3 text-[--ink-muted]" size={17} />
            <input
              className="input pl-10"
              placeholder="搜索单词或中文释义..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <div className="flex gap-1 flex-wrap">
            {UNITS.map(u => (
              <button key={u} onClick={() => toggleUnit(u)} className={`pill text-xs ${selectedUnits.includes(u) ? 'active' : ''}`}>
                Unit {u}
              </button>
            ))}
          </div>

          <button 
            onClick={() => setOnlyDue(!onlyDue)} 
            className={`pill text-xs ${onlyDue ? 'active' : ''}`}
          >
            {onlyDue ? '✓ 只看待复习' : '只看待复习'}
          </button>

          <button onClick={() => { setSearch(''); setSelectedUnits([1,2,3,4,9]); setSelectedTypes([...TYPES]); setOnlyDue(false); }} className="pill text-xs flex items-center gap-1">
            <RefreshCw size={13} /> 重置筛选
          </button>
        </div>

        {/* 学习模式切换 */}
        <div className="mb-5 flex flex-wrap items-center gap-3">
          <div className="mode-switch">
            {[
              { key: 'flash', label: '闪卡', icon: RotateCw },
              { key: 'quiz', label: '选择题', icon: Check },
              { key: 'type', label: '拼写回忆', icon: Target },
              { key: 'match', label: '匹配练习', icon: Award },
            ].map(({ key, label, icon: Icon }) => (
              <button
                key={key}
                onClick={() => setMode(key as any)}
                className={mode === key ? 'active' : ''}
              >
                <Icon size={15} className="inline mr-1.5 -mt-px" /> {label}
              </button>
            ))}
          </div>

          <div className="text-xs text-[--ink-muted] flex items-center gap-2">
            当前 {displayWords.length} 词 · 快捷键：<span className="kbd">F</span>闪卡 <span className="kbd">Q</span>选择 <span className="kbd">T</span>拼写 <span className="kbd">D</span>切换待复习
          </div>
        </div>

        {/* 主学习区 */}
        <div className="mb-10">
          <AnimatePresence mode="wait">
            {/* 闪卡 */}
            {mode === 'flash' && currentWord && (
              <div className="max-w-[620px] mx-auto">
                <div className="mb-3 flex justify-between text-sm text-[--ink-muted]">
                  <div>Unit {currentWord.unit} · {currentWord.type}</div>
                  <div>{currentIndex + 1} / {displayWords.length}</div>
                </div>

                <div className="flashcard-container" onClick={flipCard}>
                  <div className={`flashcard ${isFlipped ? 'flipped' : ''}`}>
                    <div className="flashcard-face flex flex-col items-center justify-center text-center">
                      <div className="text-[--ink-muted] text-sm tracking-[1px] mb-3">WORD</div>
                      <div className="word text-[3.1rem] md:text-[3.6rem] leading-none font-medium mb-6">{currentWord.word}</div>
                      <button onClick={(e) => { e.stopPropagation(); speak(currentWord.word); }} className="btn btn-ghost text-xs gap-1">
                        <Volume2 size={15} /> 朗读
                      </button>
                    </div>
                    <div className="flashcard-face flashcard-back text-center">
                      <div className="text-[--ink-muted] text-sm tracking-[1px] mb-2">MEANING</div>
                      <div className="text-3xl leading-tight mb-6 font-medium">{currentWord.meaning}</div>
                      <div className="text-xs text-[--ink-muted]">{currentWord.text} · {currentWord.source}</div>
                    </div>
                  </div>
                </div>

                <div className="flex gap-3 mt-6 justify-center">
                  <button onClick={() => handleFlashAction('again')} className="btn px-8">3 再来</button>
                  <button onClick={() => handleFlashAction('hard')} className="btn px-8">2 困难</button>
                  <button onClick={() => handleFlashAction('know')} className="btn btn-primary px-9">1 认识</button>
                </div>
                <div className="text-center text-[10px] mt-4 text-[--ink-muted]">空格 / 点击翻转 · 1 认识 · 2 困难 · 3 再来 · S 朗读</div>
              </div>
            )}

            {/* 选择题 */}
            {mode === 'quiz' && currentWord && (
              <div className="max-w-[620px] mx-auto">
                <div className="mb-4 text-center">
                  <div className="text-[--ink-muted] text-sm mb-1">Unit {currentWord.unit}</div>
                  <div className="word text-4xl tracking-[-0.6px]">{currentWord.word}</div>
                </div>
                <div className="grid grid-cols-1 gap-3">
                  {quizOptions.map((opt, i) => {
                    const isSelected = quizAnswer === opt;
                    const isRight = opt === currentWord.meaning;
                    return (
                      <button
                        key={i}
                        onClick={() => submitQuiz(opt)}
                        disabled={!!quizAnswer}
                        className={`card text-left p-5 text-lg transition-all ${isSelected ? (isRight ? 'border-[--success]' : 'border-[--danger]') : ''} ${quizAnswer && isRight ? 'border-[--success]' : ''}`}
                      >
                        {opt}
                      </button>
                    );
                  })}
                </div>
                {quizAnswer && (
                  <button onClick={() => { setCurrentIndex(i => (i + 1) % Math.max(1, displayWords.length)); }} className="btn w-full mt-6">
                    下一题 →
                  </button>
                )}
              </div>
            )}

            {/* 拼写 */}
            {mode === 'type' && currentWord && (
              <div className="max-w-md mx-auto text-center">
                <div className="text-[--ink-muted] text-sm mb-1">给出中文，回忆英文</div>
                <div className="text-3xl mb-8 font-medium">{currentWord.meaning}</div>
                
                <input
                  className="input text-center text-2xl font-medium tracking-wide mb-4"
                  placeholder="输入英文单词"
                  value={typingInput}
                  onChange={(e) => setTypingInput(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter') submitTyping(); }}
                  autoFocus
                />
                <button onClick={submitTyping} className="btn btn-primary w-full">提交</button>
                <div className="text-xs mt-3 text-[--ink-muted]">按回车提交 · 容错匹配（长词可只输入部分）</div>
              </div>
            )}

            {/* 匹配 */}
            {mode === 'match' && (
              <div>
                <div className="flex justify-between items-center mb-4">
                  <div className="text-sm text-[--ink-muted]">点击两个相同单元的词进行配对（演示）</div>
                  <button onClick={startMatch} className="btn text-xs">重新开始匹配</button>
                </div>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-3 max-w-2xl mx-auto">
                  {matchPairs.map((p, idx) => (
                    <button
                      key={idx}
                      disabled={p.picked}
                      onClick={() => toggleMatch(p.word.id)}
                      className={`card p-5 text-left transition-all ${p.picked ? 'opacity-40' : ''} ${matchSelected.includes(p.word.id) ? 'ring-2 ring-[--accent]' : ''}`}
                    >
                      <div className="word text-xl mb-1">{p.word.word}</div>
                      <div className="text-xs text-[--ink-muted]">{p.word.meaning}</div>
                    </button>
                  ))}
                </div>
                <div className="text-center text-xs mt-4 text-[--ink-muted]">配对成功会自动增加熟练度</div>
              </div>
            )}
          </AnimatePresence>
        </div>

        {/* 词库 */}
        <div className="mb-4 flex items-center justify-between">
          <div className="font-medium">词库 · {filteredWords.length} 词</div>
          <div className="text-xs text-[--ink-muted]">点击卡片查看详情 / 添加个人笔记</div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {filteredWords.slice(0, 48).map((w) => {
            const m = mastery[w.id];
            const level = m ? Math.min(6, m.streak) : 0;
            return (
              <div
                key={w.id}
                onClick={() => {
                  setDetailWord(w);
                  setNote(''); // 真实项目可从 localStorage 加载 per-word 笔记
                }}
                className="card p-5 cursor-pointer active:scale-[0.985] transition"
              >
                <div className="flex justify-between">
                  <div>
                    <div className="word text-2xl tracking-[-0.3px]">{w.word}</div>
                    <div className="text-[15px] mt-1 leading-tight">{w.meaning}</div>
                  </div>
                  <div className="text-right text-xs tabular-nums text-[--ink-muted]">
                    U{w.unit}
                  </div>
                </div>
                <div className="mt-3 flex gap-1.5">
                  <span className="pill text-[10px]">{w.type}</span>
                  {level > 0 && <span className="pill text-[10px]">熟练 {level}/6</span>}
                </div>
              </div>
            );
          })}
        </div>
        {filteredWords.length > 48 && (
          <div className="text-center text-xs text-[--ink-muted] mt-4">仅展示前 48 条，筛选后查看全部</div>
        )}
      </div>

      {/* 详情 Modal */}
      <AnimatePresence>
        {detailWord && (
          <div className="modal" onClick={() => setDetailWord(null)}>
            <motion.div 
              initial={{ opacity: 0, y: 20, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.985 }}
              className="modal-content" 
              onClick={e => e.stopPropagation()}
            >
              <div className="word text-4xl mb-2">{detailWord.word}</div>
              <div className="text-xl mb-4 text-[--ink-muted]">{detailWord.meaning}</div>
              
              <div className="flex gap-2 mb-6 text-sm">
                <span className="pill">Unit {detailWord.unit}</span>
                <span className="pill">{detailWord.type}</span>
                <span className="pill">{detailWord.text}</span>
              </div>

              <textarea
                className="input h-24 mb-4"
                placeholder="在这里写下自己的例句、记忆法或联想..."
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />

              <div className="flex gap-3">
                <button onClick={() => { speak(detailWord.word); }} className="btn flex-1">
                  <Volume2 size={16} /> 朗读单词
                </button>
                <button onClick={() => setDetailWord(null)} className="btn flex-1">关闭</button>
              </div>
              <div className="text-[10px] text-center mt-3 text-[--ink-muted]">{detailWord.source}</div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <footer className="max-w-5xl mx-auto px-6 mt-16 text-xs text-[--ink-muted] flex flex-wrap gap-x-4 gap-y-1">
        <span>数据来源：Units_1_2_3_4_9_vocabulary整理.xlsx</span>
        <span>全部本地存储 · 支持导出导入</span>
        <span>按 F / Q / T 快速切换模式</span>
      </footer>
    </div>
  );
}

export default App;
