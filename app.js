/* ===== 单词打卡 · 应用核心逻辑 ===== */

var App = {
  data: null,
  currentTab: 'home',
  studyMode: 'new',
  studySession: null,
  calendarDate: new Date(),
  chartsInitialized: false,

  // ===== 初始化 =====
  init: function() {
    this.loadData();
    this.wordData = {
      college: window.VOCAB_DATA ? window.VOCAB_DATA.college : (window.COLLEGE_WORDS || []),
      kaoyan: window.VOCAB_DATA ? window.VOCAB_DATA.kaoyan : (window.KAOYAN_WORDS || [])
    };
    this.checkStreakValidity();
    this.renderAll();
    this.bindEvents();
  },

  // ===== 合并去重词库 =====
  combineWords: function(base, extra) {
    var result = (base || []).slice();
    var seen = {};
    for (var i = 0; i < result.length; i++) {
      if (result[i] && result[i][0]) {
        seen[result[i][0].toLowerCase()] = true;
      }
    }
    if (extra && extra.length) {
      for (var j = 0; j < extra.length; j++) {
        if (extra[j] && extra[j][0]) {
          var word = extra[j][0].toLowerCase();
          if (!seen[word]) {
            result.push(extra[j]);
            seen[word] = true;
          }
        }
      }
    }
    return result;
  },

  // ===== 数据管理 =====
  getDefaultData: function() {
    return {
      settings: {
        wordBank: 'college',
        dailyTarget: 30,
        deadline: ''
      },
      progress: {
        college: { learned: [], mastered: [], reviewing: [], currentIndex: 0 },
        kaoyan: { learned: [], mastered: [], reviewing: [], currentIndex: 0 }
      },
      checkin: {
        history: {},
        streak: 0,
        lastDate: '',
        totalDays: 0
      },
      studyLog: {}
    };
  },

  loadData: function() {
    try {
      var saved = localStorage.getItem('vocab_app_data');
      if (saved) {
        this.data = JSON.parse(saved);
        // 确保数据结构完整
        var def = this.getDefaultData();
        if (!this.data.settings) this.data.settings = def.settings;
        if (!this.data.progress) this.data.progress = def.progress;
        if (!this.data.progress.college) this.data.progress.college = def.progress.college;
        if (!this.data.progress.kaoyan) this.data.progress.kaoyan = def.progress.kaoyan;
        if (!this.data.checkin) this.data.checkin = def.checkin;
        if (!this.data.studyLog) this.data.studyLog = {};
      } else {
        this.data = this.getDefaultData();
      }
    } catch (e) {
      this.data = this.getDefaultData();
    }
  },

  saveData: function() {
    try {
      localStorage.setItem('vocab_app_data', JSON.stringify(this.data));
    } catch (e) {
      console.error('保存失败:', e);
    }
  },

  // ===== 词库访问 =====
  getWords: function() {
    return this.wordData[this.data.settings.wordBank] || [];
  },

  getWordCount: function() {
    return this.getWords().length;
  },

  getProgress: function() {
    return this.data.progress[this.data.settings.wordBank];
  },

  getBankName: function() {
    return this.data.settings.wordBank === 'college' ? '大学英语' : '考研英语';
  },

  getExamTarget: function() {
    return this.data.settings.wordBank === 'college' ? 6000 : 5500;
  },

  // ===== 工具函数 =====
  getTodayStr: function() {
    var d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  },

  getDateStr: function(date) {
    return date.getFullYear() + '-' + String(date.getMonth() + 1).padStart(2, '0') + '-' + String(date.getDate()).padStart(2, '0');
  },

  getYesterdayStr: function() {
    var d = new Date();
    d.setDate(d.getDate() - 1);
    return this.getDateStr(d);
  },

  getGreeting: function() {
    var h = new Date().getHours();
    if (h < 6) return '夜深了，注意休息';
    if (h < 9) return '早上好，开始学习吧';
    if (h < 12) return '上午好，加油学习';
    if (h < 14) return '中午好，午休一下';
    if (h < 18) return '下午好，继续努力';
    if (h < 22) return '晚上好，坚持打卡';
    return '夜深了，早点休息';
  },

  formatDate: function() {
    var d = new Date();
    var days = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
    return (d.getMonth() + 1) + '月' + d.getDate() + '日 ' + days[d.getDay()];
  },

  // ===== Streak 管理 =====
  checkStreakValidity: function() {
    var today = this.getTodayStr();
    var yesterday = this.getYesterdayStr();
    if (this.data.checkin.lastDate !== today && this.data.checkin.lastDate !== yesterday) {
      this.data.checkin.streak = 0;
      this.saveData();
    }
  },

  // ===== Tab 导航 =====
  switchTab: function(tab) {
    this.currentTab = tab;
    // 隐藏所有 tab
    var tabs = document.querySelectorAll('.tab-content');
    for (var i = 0; i < tabs.length; i++) {
      tabs[i].classList.remove('active');
    }
    document.getElementById('tab-' + tab).classList.add('active');

    // 更新导航栏
    var navs = document.querySelectorAll('.nav-item');
    for (var j = 0; j < navs.length; j++) {
      navs[j].classList.remove('active');
    }
    document.querySelector('.nav-item[data-tab="' + tab + '"]').classList.add('active');

    // 渲染对应 tab
    if (tab === 'home') this.renderHome();
    if (tab === 'study') this.renderStudy();
    if (tab === 'checkin') this.renderCheckin();
    if (tab === 'stats') this.renderStats();
    if (tab === 'settings') this.renderSettings();

    // 滚动到顶部
    window.scrollTo(0, 0);
  },

  // ===== 渲染所有 =====
  renderAll: function() {
    this.renderHome();
    this.updateBankBadge();
    // 初始化时更新设置页的词库数量显示
    var collegeCountEl = document.getElementById('bankCollegeCount');
    var kaoyanCountEl = document.getElementById('bankKaoyanCount');
    if (collegeCountEl) collegeCountEl.textContent = 'CET-4 / CET-6 · ' + this.wordData.college.length + ' 词';
    if (kaoyanCountEl) kaoyanCountEl.textContent = '全国硕士研究生 · ' + this.wordData.kaoyan.length + ' 词';
  },

  updateBankBadge: function() {
    document.getElementById('bankBadge').textContent = this.getBankName();
  },

  // ===== 首页 =====
  renderHome: function() {
    var prog = this.getProgress();
    var total = this.getWordCount();
    var learned = prog.learned.length;
    var mastered = prog.mastered.length;
    var reviewing = prog.reviewing.length;
    var todayLog = this.data.studyLog[this.getTodayStr()] || { studied: 0 };
    var todayStudied = todayLog.studied || 0;
    var target = this.data.settings.dailyTarget;
    var completion = total > 0 ? Math.round(learned / total * 100) : 0;

    document.getElementById('homeDate').textContent = this.formatDate();
    document.getElementById('homeGreeting').textContent = this.getGreeting();
    document.getElementById('homeStreak').textContent = this.data.checkin.streak;
    document.getElementById('homeLearned').textContent = learned;
    document.getElementById('homeTodayProgress').textContent = todayStudied + ' / ' + target;
    var pct = target > 0 ? Math.min(100, Math.round(todayStudied / target * 100)) : 0;
    document.getElementById('homeProgressFill').style.width = pct + '%';

    document.getElementById('homeBankName').textContent = this.getBankName();
    document.getElementById('homeBankTotal').textContent = total + ' 词';
    document.getElementById('homeMastered').textContent = mastered + ' 词';
    document.getElementById('homeReviewing').textContent = reviewing + ' 词';
    document.getElementById('homeCompletion').textContent = completion + '%';

    // 打卡按钮状态
    var checkedToday = this.data.checkin.history[this.getTodayStr()];
    var btn = document.getElementById('homeCheckinBtn');
    var txt = document.getElementById('homeCheckinText');
    if (checkedToday) {
      btn.classList.add('done');
      txt.textContent = '今日已打卡 ✓';
    } else {
      btn.classList.remove('done');
      txt.textContent = '今日打卡';
    }
  },

  // ===== 学习 Tab =====
  setStudyMode: function(mode) {
    this.studyMode = mode;
    document.getElementById('modeNew').classList.toggle('active', mode === 'new');
    document.getElementById('modeReview').classList.toggle('active', mode === 'review');
    this.studySession = null;
    this.renderStudy();
  },

  renderStudy: function() {
    var prog = this.getProgress();
    var total = this.getWordCount();

    // 更新 badge
    var newCount = total - prog.learned.length;
    var reviewCount = prog.reviewing.length;
    document.getElementById('newBadge').textContent = newCount;
    document.getElementById('reviewBadge').textContent = reviewCount;

    var container = document.getElementById('studyContent');

    // 如果没有活跃 session，显示开始界面
    if (!this.studySession || this.studySession.currentIndex >= this.studySession.words.length) {
      this.renderStudyStart(container);
      return;
    }

    // 渲染 flashcard
    this.renderFlashcard(container);
  },

  renderStudyStart: function(container) {
    var prog = this.getProgress();
    var total = this.getWordCount();
    var mode = this.studyMode;

    if (mode === 'new') {
      var remaining = total - prog.learned.length;
      if (remaining <= 0) {
        container.innerHTML = '<div class="study-empty">' +
          '<div class="icon">🎉</div>' +
          '<h3>全部学完啦！</h3>' +
          '<p>当前词库 ' + total + ' 词已全部学习完毕<br>可以去复习巩固，或切换另一个词库</p>' +
          '<button class="start-study-btn" style="width:auto;padding:12px 32px" onclick="App.setStudyMode(\'review\')">去复习</button>' +
          '</div>';
        return;
      }
      var target = Math.min(this.data.settings.dailyTarget, remaining);
      container.innerHTML = '<div class="card" style="text-align:center;padding:40px 20px">' +
        '<div style="font-size:48px;margin-bottom:16px">📚</div>' +
        '<h3 style="font-size:18px;margin-bottom:8px">新词学习</h3>' +
        '<p style="font-size:14px;color:var(--muted);margin-bottom:8px">剩余 ' + remaining + ' 词待学习</p>' +
        '<p style="font-size:14px;color:var(--muted);margin-bottom:24px">本次将学习 ' + target + ' 个新词</p>' +
        '<button class="start-study-btn" style="width:auto;padding:14px 48px" onclick="App.startStudySession()">开始学习</button>' +
        '</div>';
    } else {
      if (prog.reviewing.length === 0) {
        container.innerHTML = '<div class="study-empty">' +
          '<div class="icon">✅</div>' +
          '<h3>暂无需复习的单词</h3>' +
          '<p>所有单词都已掌握！<br>继续学习新词来积累更多吧</p>' +
          '<button class="start-study-btn" style="width:auto;padding:12px 32px" onclick="App.setStudyMode(\'new\')">学习新词</button>' +
          '</div>';
        return;
      }
      var reviewTarget = Math.min(this.data.settings.dailyTarget, prog.reviewing.length);
      container.innerHTML = '<div class="card" style="text-align:center;padding:40px 20px">' +
        '<div style="font-size:48px;margin-bottom:16px">🔄</div>' +
        '<h3 style="font-size:18px;margin-bottom:8px">复习巩固</h3>' +
        '<p style="font-size:14px;color:var(--muted);margin-bottom:8px">' + prog.reviewing.length + ' 词待复习</p>' +
        '<p style="font-size:14px;color:var(--muted);margin-bottom:24px">本次将复习 ' + reviewTarget + ' 个单词</p>' +
        '<button class="start-study-btn" style="width:auto;padding:14px 48px" onclick="App.startStudySession()">开始复习</button>' +
        '</div>';
    }
  },

  startStudySession: function() {
    var prog = this.getProgress();
    var total = this.getWordCount();
    var target = this.data.settings.dailyTarget;
    var words = [];

    if (this.studyMode === 'new') {
      // 获取未学习的词
      var learnedSet = {};
      for (var i = 0; i < prog.learned.length; i++) {
        learnedSet[prog.learned[i]] = true;
      }
      var count = 0;
      for (var j = 0; j < total && count < target; j++) {
        if (!learnedSet[j]) {
          words.push(j);
          count++;
        }
      }
    } else {
      // 获取复习列表中的词
      var reviewList = prog.reviewing.slice();
      // 随机打乱
      for (var k = reviewList.length - 1; k > 0; k--) {
        var idx = Math.floor(Math.random() * (k + 1));
        var temp = reviewList[k];
        reviewList[k] = reviewList[idx];
        reviewList[idx] = temp;
      }
      words = reviewList.slice(0, Math.min(target, reviewList.length));
    }

    if (words.length === 0) {
      this.renderStudy();
      return;
    }

    this.studySession = {
      words: words,
      currentIndex: 0,
      flipped: false,
      knownCount: 0,
      unknownCount: 0
    };

    this.renderStudy();
  },

  renderFlashcard: function(container) {
    var s = this.studySession;
    var wordIdx = s.words[s.currentIndex];
    var wordData = this.getWords()[wordIdx];
    if (!wordData) {
      this.finishStudySession();
      return;
    }

    var word = wordData[0];
    var phonetic = wordData[1];
    var meaning = wordData[2];
    var example = wordData[3];
    var progress = ((s.currentIndex + 1) / s.words.length * 100).toFixed(0);

    container.innerHTML =
      '<div class="study-session-bar">' +
        '<div class="session-progress"><div class="progress-bar"><div class="progress-fill" style="width:' + progress + '%"></div></div></div>' +
        '<div class="session-count">' + (s.currentIndex + 1) + ' / ' + s.words.length + '</div>' +
      '</div>' +
      '<div class="flashcard-container">' +
        '<div class="flashcard' + (s.flipped ? ' flipped' : '') + '" id="flashcard" onclick="App.flipCard()">' +
          '<div class="card-face card-front">' +
            '<div class="fc-word">' + this.escape(word) + '</div>' +
            '<div class="fc-phonetic">' + this.escape(phonetic) + '</div>' +
            '<div class="fc-hint">点击查看释义</div>' +
          '</div>' +
          '<div class="card-face card-back">' +
            '<div class="fc-word-back">' + this.escape(word) + '</div>' +
            '<div class="fc-phonetic-back">' + this.escape(phonetic) + '</div>' +
            '<div class="fc-meaning">' + this.escape(meaning) + '</div>' +
            (example ? '<div class="fc-example">' + this.escape(example) + '</div>' : '') +
          '</div>' +
        '</div>' +
      '</div>' +
      '<div class="study-actions">' +
        '<button class="study-btn btn-unknown" onclick="App.markWord(false)"' + (s.flipped ? '' : ' disabled') + '>' +
          '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>' +
          '不认识' +
        '</button>' +
        '<button class="study-btn btn-known" onclick="App.markWord(true)"' + (s.flipped ? '' : ' disabled') + '>' +
          '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"/></svg>' +
          '认识' +
        '</button>' +
      '</div>';
  },

  flipCard: function() {
    if (!this.studySession) return;
    this.studySession.flipped = !this.studySession.flipped;
    var card = document.getElementById('flashcard');
    if (card) {
      card.classList.toggle('flipped', this.studySession.flipped);
    }
    // 启用/禁用按钮
    var btns = document.querySelectorAll('.study-btn');
    for (var i = 0; i < btns.length; i++) {
      btns[i].disabled = !this.studySession.flipped;
    }
  },

  markWord: function(known) {
    var s = this.studySession;
    if (!s || !s.flipped) return;

    var wordIdx = s.words[s.currentIndex];
    var prog = this.getProgress();

    if (this.studyMode === 'new') {
      // 新词模式
      if (!prog.learned.includes(wordIdx)) {
        prog.learned.push(wordIdx);
      }
      if (known) {
        if (!prog.mastered.includes(wordIdx)) prog.mastered.push(wordIdx);
        prog.reviewing = prog.reviewing.filter(function(x) { return x !== wordIdx; });
        s.knownCount++;
      } else {
        if (!prog.reviewing.includes(wordIdx)) prog.reviewing.push(wordIdx);
        prog.mastered = prog.mastered.filter(function(x) { return x !== wordIdx; });
        s.unknownCount++;
      }
    } else {
      // 复习模式
      if (known) {
        prog.mastered.push(wordIdx);
        prog.reviewing = prog.reviewing.filter(function(x) { return x !== wordIdx; });
        s.knownCount++;
      } else {
        s.unknownCount++;
      }
    }

    // 更新今日学习记录
    var today = this.getTodayStr();
    if (!this.data.studyLog[today]) {
      this.data.studyLog[today] = { studied: 0, mastered: 0 };
    }
    this.data.studyLog[today].studied++;

    this.saveData();

    // 下一词
    s.currentIndex++;
    s.flipped = false;

    if (s.currentIndex >= s.words.length) {
      this.finishStudySession();
    } else {
      this.renderStudy();
    }
  },

  finishStudySession: function() {
    var s = this.studySession;
    if (!s) return;

    var total = s.words.length;
    var known = s.knownCount;
    var accuracy = total > 0 ? Math.round(known / total * 100) : 0;
    var modeText = this.studyMode === 'new' ? '新词学习' : '复习巩固';

    this.studySession = null;
    this.fireConfetti();

    this.showModal(
      '<div class="modal-icon">🎉</div>' +
      '<div class="modal-title">' + modeText + '完成！</div>' +
      '<div class="modal-text">' +
        '本次学习 ' + total + ' 词<br>' +
        '掌握 ' + known + ' 词 · 正确率 ' + accuracy + '%' +
      '</div>' +
      '<div class="modal-actions">' +
        '<button class="modal-btn modal-btn-cancel" onclick="App.closeModal();App.switchTab(\'home\')">返回首页</button>' +
        '<button class="modal-btn modal-btn-confirm" onclick="App.closeModal();App.renderStudy()">继续学习</button>' +
      '</div>'
    );

    // 检查是否今天还没打卡
    var checkedToday = this.data.checkin.history[this.getTodayStr()];
    if (!checkedToday) {
      setTimeout(function() {
        App.showToast('今日还没打卡，记得打卡哦！');
      }, 2000);
    }

    this.renderHome();
  },

  // ===== 打卡 Tab =====
  renderCheckin: function() {
    var today = this.getTodayStr();
    var checkedToday = this.data.checkin.history[today];

    document.getElementById('checkinStreak').textContent = this.data.checkin.streak;
    document.getElementById('totalCheckinDays').textContent = this.data.checkin.totalDays;

    // 本月打卡
    var monthStr = today.substring(0, 7);
    var monthCount = 0;
    var history = this.data.checkin.history;
    for (var key in history) {
      if (key.substring(0, 7) === monthStr) monthCount++;
    }
    document.getElementById('monthCheckinDays').textContent = monthCount;

    // 打卡按钮状态
    var btn = document.getElementById('checkinActionBtn');
    var txt = document.getElementById('checkinActionText');
    if (checkedToday) {
      btn.classList.add('done');
      txt.textContent = '今日已打卡 ✓';
    } else {
      btn.classList.remove('done');
      txt.textContent = '今日打卡';
    }

    this.renderCalendar();
  },

  doCheckin: function() {
    var today = this.getTodayStr();
    if (this.data.checkin.history[today]) {
      this.showToast('今日已打卡，明天继续！');
      return;
    }

    var yesterday = this.getYesterdayStr();
    var yesterdayChecked = this.data.checkin.history[yesterday];

    // 记录打卡
    this.data.checkin.history[today] = { checked: true, time: new Date().toISOString() };
    this.data.checkin.totalDays++;

    // 更新连续天数
    if (yesterdayChecked) {
      this.data.checkin.streak++;
    } else {
      this.data.checkin.streak = 1;
    }
    this.data.checkin.lastDate = today;

    this.saveData();
    this.fireConfetti();

    var streakMsg = this.data.checkin.streak > 1 ?
      '打卡成功！连续' + this.data.checkin.streak + '天 🔥' :
      '打卡成功！继续加油 💪';

    this.showToast(streakMsg);

    // 刷新页面
    this.renderHome();
    if (this.currentTab === 'checkin') this.renderCheckin();
  },

  renderCalendar: function() {
    var d = this.calendarDate;
    var year = d.getFullYear();
    var month = d.getMonth();

    document.getElementById('calMonthLabel').textContent = year + '年' + (month + 1) + '月';

    var firstDay = new Date(year, month, 1).getDay();
    var daysInMonth = new Date(year, month + 1, 0).getDate();
    var today = new Date();
    var todayStr = this.getTodayStr();

    var html = '';
    // 空白填充
    for (var i = 0; i < firstDay; i++) {
      html += '<div class="cal-day empty"></div>';
    }
    // 日期
    for (var day = 1; day <= daysInMonth; day++) {
      var dateStr = year + '-' + String(month + 1).padStart(2, '0') + '-' + String(day).padStart(2, '0');
      var classes = 'cal-day';
      var checked = this.data.checkin.history[dateStr];
      var isToday = dateStr === todayStr;
      var isFuture = new Date(year, month, day) > today;

      if (checked) classes += ' checked';
      if (isToday) classes += ' today';
      if (isFuture) classes += ' future';

      html += '<div class="' + classes + '">' + day + '</div>';
    }

    document.getElementById('calendarGrid').innerHTML = html;
  },

  changeMonth: function(delta) {
    var d = new Date(this.calendarDate);
    d.setMonth(d.getMonth() + delta);
    this.calendarDate = d;
    this.renderCalendar();
  },

  // ===== 统计 Tab =====
  renderStats: function() {
    var prog = this.getProgress();
    var total = this.getWordCount();
    var learned = prog.learned.length;
    var mastered = prog.mastered.length;
    var reviewing = prog.reviewing.length;
    var remaining = total - learned;

    document.getElementById('statsTotalLearned').textContent = learned;
    document.getElementById('statsBankInfo').textContent = this.getBankName() + ' · ' + learned + '/' + total;
    document.getElementById('statsMastered').textContent = mastered;
    document.getElementById('statsReviewing').textContent = reviewing;
    document.getElementById('statsRemaining').textContent = remaining;

    // 渲染图表
    if (typeof Charts !== 'undefined' && typeof echarts !== 'undefined') {
      Charts.renderAll(prog, total, this.data.studyLog, this.data.checkin.history);
    }
  },

  // ===== 设置 Tab =====
  renderSettings: function() {
    // 词库选择
    document.getElementById('bankCollege').classList.toggle('active', this.data.settings.wordBank === 'college');
    document.getElementById('bankKaoyan').classList.toggle('active', this.data.settings.wordBank === 'kaoyan');

    // 动态词库数量
    document.getElementById('bankCollegeCount').textContent = 'CET-4 / CET-6 · ' + this.wordData.college.length + ' 词';
    document.getElementById('bankKaoyanCount').textContent = '全国硕士研究生 · ' + this.wordData.kaoyan.length + ' 词';

    // 每日目标
    document.getElementById('targetSlider').value = this.data.settings.dailyTarget;
    document.getElementById('targetDisplay').textContent = this.data.settings.dailyTarget + '词/天';
    var presets = document.querySelectorAll('.target-preset');
    for (var i = 0; i < presets.length; i++) {
      presets[i].classList.toggle('active', parseInt(presets[i].textContent) === this.data.settings.dailyTarget);
    }

    // 考试日期
    document.getElementById('deadlineInput').value = this.data.settings.deadline || '';
    this.updateDeadlineInfo();
  },

  switchWordBank: function(bank) {
    if (this.data.settings.wordBank === bank) return;
    this.data.settings.wordBank = bank;
    this.saveData();
    this.updateBankBadge();
    this.studySession = null;
    this.showToast('已切换到' + this.getBankName());
    this.renderSettings();
    this.renderHome();
  },

  setDailyTarget: function(value) {
    var v = parseInt(value);
    this.data.settings.dailyTarget = v;
    this.saveData();
    document.getElementById('targetDisplay').textContent = v + '词/天';
    document.getElementById('targetSlider').value = v;
    var presets = document.querySelectorAll('.target-preset');
    for (var i = 0; i < presets.length; i++) {
      presets[i].classList.toggle('active', parseInt(presets[i].textContent) === v);
    }
  },

  setDeadline: function(date) {
    this.data.settings.deadline = date;
    this.saveData();
    this.updateDeadlineInfo();
    this.showToast('考试日期已设置');
  },

  updateDeadlineInfo: function() {
    var info = document.getElementById('deadlineInfo');
    if (!this.data.settings.deadline) {
      info.textContent = '';
      return;
    }
    var deadline = new Date(this.data.settings.deadline);
    var today = new Date();
    today.setHours(0, 0, 0, 0);
    deadline.setHours(0, 0, 0, 0);
    var diff = Math.ceil((deadline - today) / (1000 * 60 * 60 * 24));
    if (diff < 0) {
      info.textContent = '考试日期已过';
    } else if (diff === 0) {
      info.textContent = '今天就是考试日！加油！';
    } else {
      var prog = this.getProgress();
      var remaining = this.getWordCount() - prog.learned.length;
      var perDay = diff > 0 ? Math.ceil(remaining / diff) : 0;
      info.textContent = '距考试还有 ' + diff + ' 天 · 每天需学 ' + perDay + ' 词';
    }
  },

  confirmReset: function() {
    this.showModal(
      '<div class="modal-icon">⚠️</div>' +
      '<div class="modal-title">确认重置？</div>' +
      '<div class="modal-text">所有学习进度、打卡记录将被清空，此操作不可撤销。</div>' +
      '<div class="modal-actions">' +
        '<button class="modal-btn modal-btn-cancel" onclick="App.closeModal()">取消</button>' +
        '<button class="modal-btn modal-btn-danger" onclick="App.resetProgress()">确认重置</button>' +
      '</div>'
    );
  },

  resetProgress: function() {
    this.data = this.getDefaultData();
    this.saveData();
    this.studySession = null;
    this.closeModal();
    this.showToast('已重置所有进度');
    this.updateBankBadge();
    this.renderAll();
    this.renderSettings();
  },

  // ===== Toast & Modal =====
  showToast: function(msg) {
    var toast = document.getElementById('toast');
    toast.textContent = msg;
    toast.classList.add('show');
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(function() {
      toast.classList.remove('show');
    }, 2500);
  },

  showModal: function(content) {
    document.getElementById('modalContent').innerHTML = content;
    document.getElementById('modal').classList.add('show');
  },

  closeModal: function() {
    document.getElementById('modal').classList.remove('show');
  },

  // ===== 彩纸动画 =====
  fireConfetti: function() {
    var colors = ['#4f6ef7', '#7c5cf7', '#f97373', '#f59e0b', '#22c55e', '#06b6d4'];
    for (var i = 0; i < 30; i++) {
      var c = document.createElement('div');
      c.className = 'confetti';
      c.style.left = Math.random() * 100 + '%';
      c.style.background = colors[Math.floor(Math.random() * colors.length)];
      c.style.animationDelay = Math.random() * 0.5 + 's';
      c.style.animationDuration = (2 + Math.random() * 1.5) + 's';
      if (Math.random() > 0.5) {
        c.style.borderRadius = '50%';
      }
      document.body.appendChild(c);
      (function(el) {
        setTimeout(function() { el.remove(); }, 4000);
      })(c);
    }
  },

  // ===== HTML 转义 =====
  escape: function(str) {
    if (!str) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  },

  // ===== 事件绑定 =====
  bindEvents: function() {
    // 点击 modal 背景关闭
    document.getElementById('modal').addEventListener('click', function(e) {
      if (e.target === this) App.closeModal();
    });

    // 词库切换 - 使用事件监听器作为备用
    var bankCollege = document.getElementById('bankCollege');
    var bankKaoyan = document.getElementById('bankKaoyan');
    if (bankCollege) {
      bankCollege.addEventListener('click', function(e) {
        e.preventDefault();
        App.switchWordBank('college');
      });
    }
    if (bankKaoyan) {
      bankKaoyan.addEventListener('click', function(e) {
        e.preventDefault();
        App.switchWordBank('kaoyan');
      });
    }

    // 防止双击缩放
    var lastTouch = 0;
    document.addEventListener('touchend', function(e) {
      var now = Date.now();
      if (now - lastTouch <= 300) {
        e.preventDefault();
      }
      lastTouch = now;
    }, { passive: false });
  }
};

// ===== 启动 =====
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', function() { App.init(); });
} else {
  App.init();
}
