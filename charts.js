/* ===== 统计图表 · ECharts ===== */

var Charts = {
  instances: {},

  renderAll: function(prog, total, studyLog, checkinHistory) {
    var style = getComputedStyle(document.documentElement);
    var accent = style.getPropertyValue('--accent').trim() || '#4f6ef7';
    var accent2 = style.getPropertyValue('--accent2').trim() || '#f97373';
    var ink = style.getPropertyValue('--ink').trim() || '#1e293b';
    var muted = style.getPropertyValue('--muted').trim() || '#64748b';
    var rule = style.getPropertyValue('--rule').trim() || 'rgba(79,110,247,0.12)';
    var bg2 = style.getPropertyValue('--bg').trim() || '#eef2ff';
    var success = style.getPropertyValue('--success').trim() || '#22c55e';
    var warning = style.getPropertyValue('--warning').trim() || '#f59e0b';
    var mutedLight = style.getPropertyValue('--muted-light').trim() || '#94a3b8';

    this.renderProgressChart(prog, total, accent, accent2, ink, muted, success, warning, mutedLight, rule, bg2);
    this.renderTrendChart(studyLog, accent, accent2, ink, muted, mutedLight, rule, bg2);
    this.renderHeatmapChart(checkinHistory, accent, ink, muted, mutedLight, rule, bg2);
  },

  renderProgressChart: function(prog, total, accent, accent2, ink, muted, success, warning, mutedLight, rule, bg2) {
    var el = document.getElementById('chartProgress');
    if (!el) return;
    if (this.instances.progress) this.instances.progress.dispose();

    var mastered = prog.mastered.length;
    var reviewing = prog.reviewing.length;
    var remaining = total - prog.learned.length;

    var chart = echarts.init(el, null, { renderer: 'svg' });
    this.instances.progress = chart;

    chart.setOption({
      animation: false,
      tooltip: {
        trigger: 'item',
        formatter: '{b}: {c} ({d}%)',
        appendToBody: true,
        backgroundColor: 'rgba(30,41,59,0.9)',
        borderColor: 'transparent',
        textStyle: { color: '#fff', fontSize: 13 }
      },
      legend: {
        bottom: 5,
        itemWidth: 12,
        itemHeight: 12,
        itemGap: 16,
        textStyle: { color: muted, fontSize: 12 }
      },
      series: [{
        type: 'pie',
        radius: ['45%', '70%'],
        center: ['50%', '42%'],
        avoidLabelOverlap: true,
        label: { show: false },
        labelLine: { show: false },
        data: [
          { value: mastered, name: '已掌握', itemStyle: { color: success } },
          { value: reviewing, name: '复习中', itemStyle: { color: warning } },
          { value: remaining, name: '未学习', itemStyle: { color: mutedLight } }
        ],
        emphasis: {
          scale: true,
          scaleSize: 6,
          itemStyle: { shadowBlur: 10, shadowColor: 'rgba(0,0,0,0.15)' }
        }
      }],
      graphic: {
        type: 'text',
        left: 'center',
        top: '38%',
        style: {
          text: total > 0 ? Math.round(mastered / total * 100) + '%' : '0%',
          fontSize: 28,
          fontWeight: 700,
          fill: accent,
          textAlign: 'center'
        }
      }
    });

    window.addEventListener('resize', function() { chart.resize(); });
  },

  renderTrendChart: function(studyLog, accent, accent2, ink, muted, mutedLight, rule, bg2) {
    var el = document.getElementById('chartTrend');
    if (!el) return;
    if (this.instances.trend) this.instances.trend.dispose();

    var dates = [];
    var values = [];
    var today = new Date();

    for (var i = 13; i >= 0; i--) {
      var d = new Date(today);
      d.setDate(d.getDate() - i);
      var dateStr = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
      var label = (d.getMonth() + 1) + '/' + d.getDate();
      dates.push(label);
      var log = studyLog[dateStr];
      values.push(log && log.studied ? log.studied : 0);
    }

    var chart = echarts.init(el, null, { renderer: 'svg' });
    this.instances.trend = chart;

    chart.setOption({
      animation: false,
      tooltip: {
        trigger: 'axis',
        appendToBody: true,
        backgroundColor: 'rgba(30,41,59,0.9)',
        borderColor: 'transparent',
        textStyle: { color: '#fff', fontSize: 13 },
        formatter: function(params) {
          return params[0].name + '<br/>学习 ' + params[0].value + ' 词';
        }
      },
      grid: { left: 40, right: 16, top: 20, bottom: 30 },
      xAxis: {
        type: 'category',
        data: dates,
        axisLine: { lineStyle: { color: rule } },
        axisTick: { show: false },
        axisLabel: {
          color: mutedLight,
          fontSize: 10,
          interval: 1
        }
      },
      yAxis: {
        type: 'value',
        splitLine: { lineStyle: { color: rule, type: 'dashed' } },
        axisLabel: { color: mutedLight, fontSize: 11 },
        axisLine: { show: false },
        axisTick: { show: false }
      },
      series: [{
        type: 'bar',
        data: values,
        barWidth: '55%',
        itemStyle: {
          borderRadius: [4, 4, 0, 0],
          color: {
            type: 'linear',
            x: 0, y: 0, x2: 0, y2: 1,
            colorStops: [
              { offset: 0, color: accent },
              { offset: 1, color: 'rgba(79,110,247,0.3)' }
            ]
          }
        },
        emphasis: {
          itemStyle: { color: accent2 }
        }
      }]
    });

    window.addEventListener('resize', function() { chart.resize(); });
  },

  renderHeatmapChart: function(checkinHistory, accent, ink, muted, mutedLight, rule, bg2) {
    var el = document.getElementById('chartHeatmap');
    if (!el) return;
    if (this.instances.heatmap) this.instances.heatmap.dispose();

    var weeks = 12;
    var today = new Date();
    today.setHours(0, 0, 0, 0);

    // 计算起始日（12周前的周日）
    var start = new Date(today);
    start.setDate(start.getDate() - (weeks * 7 - 1) - start.getDay());

    var data = [];
    var maxVal = 1;
    for (var w = 0; w < weeks; w++) {
      for (var d = 0; d < 7; d++) {
        var date = new Date(start);
        date.setDate(start.getDate() + w * 7 + d);
        if (date > today) continue;
        var dateStr = date.getFullYear() + '-' + String(date.getMonth() + 1).padStart(2, '0') + '-' + String(date.getDate()).padStart(2, '0');
        var checked = checkinHistory[dateStr];
        var val = checked ? (checked.studied || 1) : 0;
        // 简单使用 1 表示打卡，0 表示未打卡
        val = checked ? 1 : 0;
        if (val > maxVal) maxVal = val;
        data.push([w, d, val]);
      }
    }

    var weekdays = ['一', '二', '三', '四', '五', '六', '日'];
    var weekLabels = [];
    for (var wl = 0; wl < weeks; wl++) {
      var wd = new Date(start);
      wd.setDate(start.getDate() + wl * 7);
      weekLabels.push((wd.getMonth() + 1) + '/' + wd.getDate());
    }

    var chart = echarts.init(el, null, { renderer: 'svg' });
    this.instances.heatmap = chart;

    chart.setOption({
      animation: false,
      tooltip: {
        appendToBody: true,
        backgroundColor: 'rgba(30,41,59,0.9)',
        borderColor: 'transparent',
        textStyle: { color: '#fff', fontSize: 12 },
        formatter: function(params) {
          var date = new Date(start);
          date.setDate(start.getDate() + params.value[0] * 7 + params.value[1]);
          var ds = (date.getMonth() + 1) + '月' + date.getDate() + '日';
          return ds + (params.value[2] > 0 ? ' 已打卡' : ' 未打卡');
        }
      },
      grid: { left: 28, right: 8, top: 8, bottom: 24 },
      xAxis: {
        type: 'category',
        data: weekLabels,
        splitArea: { show: false },
        axisLine: { show: false },
        axisTick: { show: false },
        axisLabel: { color: mutedLight, fontSize: 9, interval: 1 }
      },
      yAxis: {
        type: 'category',
        data: weekdays,
        splitArea: { show: false },
        axisLine: { show: false },
        axisTick: { show: false },
        axisLabel: { color: mutedLight, fontSize: 10 }
      },
      visualMap: {
        show: false,
        min: 0,
        max: 1,
        inRange: { color: [bg2, accent] }
      },
      series: [{
        type: 'heatmap',
        data: data,
        itemStyle: {
          borderRadius: 3,
          borderColor: 'transparent'
        },
        emphasis: {
          itemStyle: { shadowBlur: 6, shadowColor: 'rgba(0,0,0,0.15)' }
        }
      }]
    });

    window.addEventListener('resize', function() { chart.resize(); });
  }
};
