"use strict";
    /* ================= SMART INVENTORY & DEMAND FORECASTING ================= */
    const FC = { lookback: 30, cover: 14, lead: 3, deadDays: 60, filter: 'all', seasonMonth: '' };

    function poPendingMap() {
      const m = {};
      (S.purchase_orders || []).forEach(po => {
        if (!['draft', 'sent', 'partial'].includes(po.status)) return;
        (po.lines || []).forEach(l => {
          const pend = Math.max(0, r3(num(l.ordered_qty) - num(l.received_qty)));
          if (pend > 0) m[l.pid] = r3((m[l.pid] || 0) + pend);
        });
      });
      return m;
    }

    function fcAnalyze() {
      const td = today();
      const lb = Math.max(1, num(FC.lookback) || 30);
      const cov = Math.max(1, num(FC.cover) || 14);
      const lead = Math.max(0, num(FC.lead) || 3);
      const dd = Math.max(1, num(FC.deadDays) || 60);
      const dCut = ymd(new Date(new Date(td + 'T00:00:00').getTime() - lb * 864e5));
      const dDead = ymd(new Date(new Date(td + 'T00:00:00').getTime() - dd * 864e5));
      const soldLB = {}, soldDead = {}, lastSold = {};
      liveSales().forEach(s => {
        if (!s.date) return;
        (s.items || []).forEach(l => {
          const q = Math.max(0, num(l.qty) - num(l.returned_qty));
          if (!q) return;
          if (s.date >= dCut && s.date <= td) soldLB[l.pid] = (soldLB[l.pid] || 0) + q;
          if (s.date >= dDead && s.date <= td) soldDead[l.pid] = (soldDead[l.pid] || 0) + q;
          if (!lastSold[l.pid] || s.date > lastSold[l.pid]) lastSold[l.pid] = s.date;
        });
      });
      const pendMap = poPendingMap();
      return S.products.filter(p => p.active !== false).map(p => {
        const stock = num(p.stock);
        const sold = r3(soldLB[p.id] || 0);
        const avgDaily = sold / lb;
        const daysLeft = avgDaily > 0 ? Math.max(0, stock / avgDaily) : (stock > 0 ? 999 : 0);
        const pendingPO = pendMap[p.id] || 0;
        const target = Math.max(num(p.min_stock), avgDaily * (cov + lead));
        const suggested = Math.max(0, Math.ceil(target - Math.max(0, stock) - pendingPO));
        let status = 'ok';
        if (stock <= 0) status = 'out';
        else if (avgDaily > 0 && daysLeft <= lead) status = 'critical';
        else if (stock <= num(p.min_stock) || (avgDaily > 0 && daysLeft <= lead + 7)) status = 'low';
        const isDead = stock > 0 && !(soldDead[p.id] > 0);
        const isSlow = stock > 0 && !isDead && avgDaily > 0 && daysLeft > 90;
        return { p, stock, sold, avgDaily, daysLeft, pendingPO, target, suggested, status, isDead, isSlow, lastSold: lastSold[p.id] || '' };
      });
    }

    function fcSeasonal() {
      const mNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      const dNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
      const byM = Array(12).fill(0), byD = Array(7).fill(0), prodByM = Array.from({ length: 12 }, () => ({}));
      liveSales().forEach(s => {
        if (!s.date) return;
        const dt = new Date(s.date + 'T00:00:00');
        if (isNaN(dt)) return;
        const m = dt.getMonth(), d = dt.getDay();
        byM[m] += num(s.total);
        byD[d] += num(s.total);
        (s.items || []).forEach(l => {
          const q = Math.max(0, num(l.qty) - num(l.returned_qty));
          if (!q) return;
          const k = l.pid || l.name;
          prodByM[m][k] = prodByM[m][k] || { name: l.name, code: l.code, qty: 0, rev: 0 };
          prodByM[m][k].qty += q; prodByM[m][k].rev += q * num(l.rate);
        });
      });
      return { mNames, dNames, byM, byD, prodByM };
    }

    function fcBarChart(labels, vals, color = '#1ea6a2') {
      const mx = Math.max(1, ...vals);
      const w = labels.length * 46 + 16;
      return `<svg viewBox="0 0 ${w} 165" width="100%" height="165" role="img">${vals.map((v, i) => {
        const h = Math.round(v / mx * 115);
        const x = 10 + i * 46;
        return `<rect x="${x}" y="${130 - h}" width="32" height="${h}" rx="3" fill="${color}"><title>${esc(labels[i])}: ${money(v)}</title></rect><text x="${x + 16}" y="148" font-size="11" text-anchor="middle" fill="currentColor">${esc(labels[i])}</text>`;
      }).join('')}<line x1="6" y1="130" x2="${w - 6}" y2="130" stroke="#999"/></svg>`;
    }

    V.forecast = () => {
      const sub = curSub('forecast', 'reorder');
      const tabs = subtabs('forecast', [['reorder', 'Stockout & Reorder'], ['slow', 'Slow-Moving & Dead Stock'], ['seasonal', 'Seasonal Demand']]);
      const rows = fcAnalyze();
      if (sub === 'slow') {
        const dead = rows.filter(r => r.isDead).sort((a, b) => (b.stock * num(b.p.cost)) - (a.stock * num(a.p.cost)));
        const slow = rows.filter(r => r.isSlow).sort((a, b) => b.daysLeft - a.daysLeft);
        const deadVal = dead.reduce((a, r) => a + r.stock * num(r.p.cost), 0);
        const slowVal = slow.reduce((a, r) => a + r.stock * num(r.p.cost), 0);
        return `${tabs}<div class="panel"><div class="row" style="align-items:end;gap:12px;flex-wrap:wrap">
          <label class="f">No sales in last (days)<select id="fcDeadDays">${[30, 60, 90, 120].map(d => opt(d, d + ' days', FC.deadDays)).join('')}</select></label>
          <span class="muted small">Dead stock = in stock with 0 sales in window. Slow-moving = &gt; 90 days of stock at current velocity.</span>
        </div></div>
        <div class="tiles">
          <div class="tile bad"><div class="v">${dead.length}</div><div class="l">Dead stock items</div></div>
          <div class="tile bad"><div class="v">${money(deadVal)}</div><div class="l">Dead stock value (cost)</div></div>
          <div class="tile warn"><div class="v">${slow.length}</div><div class="l">Slow-moving items</div></div>
          <div class="tile warn"><div class="v">${money(slowVal)}</div><div class="l">Slow stock value (cost)</div></div>
        </div>
        <h3>Dead Stock (0 sales in last ${FC.deadDays} days)</h3>
        ${table(['Code', 'Product', '#In stock', '#Cost value', 'Last sold', 'Supplier'], dead.map(r => `<tr><td>${esc(r.p.code)}</td><td>${esc(r.p.name)}</td><td class="num">${fq(r.stock)} ${esc(r.p.unit)}</td><td class="num">${money(r.stock * num(r.p.cost))}</td><td>${r.lastSold ? fmtD(r.lastSold) : 'Never'}</td><td>${esc(r.p.supplier_id ? supName(r.p.supplier_id) : '–')}</td></tr>`), 'No dead stock found.')}
        <h3 style="margin-top:14px">Slow-Moving Stock (&gt; 90 days cover)</h3>
        ${table(['Code', 'Product', '#In stock', '#Avg/day', '#Days cover', '#Cost value'], slow.map(r => `<tr><td>${esc(r.p.code)}</td><td>${esc(r.p.name)}</td><td class="num">${fq(r.stock)} ${esc(r.p.unit)}</td><td class="num">${r.avgDaily.toFixed(2)}</td><td class="num">${Math.round(r.daysLeft)} d</td><td class="num">${money(r.stock * num(r.p.cost))}</td></tr>`), 'No slow-moving stock found.')}`;
      }
      if (sub === 'seasonal') {
        const sea = fcSeasonal();
        const peakM = sea.byM.indexOf(Math.max(...sea.byM));
        const selM = FC.seasonMonth !== '' ? +FC.seasonMonth : peakM;
        const topProds = Object.values(sea.prodByM[selM] || {}).sort((a, b) => b.rev - a.rev).slice(0, 15);
        return `${tabs}<div class="grid2">
          <div class="panel"><h3 style="margin-top:0">Monthly Sales Pattern</h3>${fcBarChart(sea.mNames, sea.byM, '#1ea6a2')}</div>
          <div class="panel"><h3 style="margin-top:0">Day-of-Week Pattern</h3>${fcBarChart(sea.dNames, sea.byD, '#3b6fd8')}</div>
        </div>
        <div class="panel"><div class="row" style="justify-content:space-between;align-items:center;margin-bottom:8px">
          <h3 style="margin:0">Top Products in ${esc(sea.mNames[selM])} ${selM === peakM && sea.byM[peakM] > 0 ? '<span class="chip ok">Peak Month</span>' : ''}</h3>
          <label class="f">Month<select id="fcSeasonM">${sea.mNames.map((m, i) => opt(i, m, selM)).join('')}</select></label>
        </div>
        ${table(['Code', 'Product', '#Qty sold', '#Sales value'], topProds.map(x => `<tr><td>${esc(x.code)}</td><td>${esc(x.name)}</td><td class="num">${fq(x.qty)}</td><td class="num">${money(x.rev)}</td></tr>`), 'No sales recorded for this month yet.')}</div>`;
      }

      const need = rows.filter(r => r.suggested > 0 || r.status !== 'ok');
      const crit = rows.filter(r => r.status === 'out' || r.status === 'critical');
      const list = (FC.filter === 'need' ? need : FC.filter === 'crit' ? crit : rows).sort((a, b) => a.daysLeft - b.daysLeft || b.suggested - a.suggested);
      const estCost = need.reduce((a, r) => a + r.suggested * num(r.p.cost), 0);
      const chip = st => st === 'out' ? '<span class="chip bad">Out of stock</span>' : st === 'critical' ? '<span class="chip bad">Critical</span>' : st === 'low' ? '<span class="chip warn">Low</span>' : '<span class="chip ok">Healthy</span>';
      return `${tabs}<div class="panel"><div class="row" style="gap:10px;align-items:end;flex-wrap:wrap">
        <label class="f">Sales lookback<select id="fcLook">${[7, 14, 30, 60, 90].map(d => opt(d, d + ' days', FC.lookback)).join('')}</select></label>
        <label class="f">Target cover (days)<input id="fcCover" type="number" min="1" max="180" value="${FC.cover}" style="width:85px"></label>
        <label class="f">Lead time (days)<input id="fcLead" type="number" min="0" max="60" value="${FC.lead}" style="width:85px"></label>
        <label class="f">Show<select id="fcFilt">${opt('all', 'All products', FC.filter)}${opt('need', 'Needs reorder', FC.filter)}${opt('crit', 'Critical / Out of stock', FC.filter)}</select></label>
        <button class="btn" type="button" data-act="fcMakePOs" ${need.some(r => r.suggested > 0) ? '' : 'disabled'}>Create Purchase Orders (${need.filter(r => r.suggested > 0).length} items)</button>
      </div></div>
      <div class="tiles">
        <div class="tile bad"><div class="v">${rows.filter(r => r.status === 'out').length}</div><div class="l">Out of stock</div></div>
        <div class="tile bad"><div class="v">${rows.filter(r => r.status === 'critical').length}</div><div class="l">Stockout within ${FC.lead}d</div></div>
        <div class="tile warn"><div class="v">${need.filter(r => r.suggested > 0).length}</div><div class="l">Items to reorder</div></div>
        <div class="tile"><div class="v">${money(estCost)}</div><div class="l">Est. reorder cost</div></div>
      </div>
      ${table(['Code', 'Product', '#Stock', '#Sold (' + FC.lookback + 'd)', '#Avg/Day', '#Days Left', '#Pending PO', '#Suggest Qty', 'Status', 'Supplier'], list.map(r => `<tr>
        <td>${esc(r.p.code)}</td><td>${esc(r.p.name)}</td><td class="num">${fq(r.stock)} ${esc(r.p.unit)}</td><td class="num">${fq(r.sold)}</td>
        <td class="num">${r.avgDaily.toFixed(2)}</td><td class="num">${r.avgDaily > 0 ? Math.round(r.daysLeft) + ' d' : (r.stock > 0 ? '∞' : '0 d')}</td>
        <td class="num">${r.pendingPO ? fq(r.pendingPO) : '–'}</td><td class="num"><b>${r.suggested > 0 ? fq(r.suggested) : '–'}</b></td>
        <td>${chip(r.status)}</td><td>${esc(r.p.supplier_id ? supName(r.p.supplier_id) : '–')}</td>
      </tr>`), 'No products match.')}`;
    };

    function fcAfter() {
      const bind = (id, k, numV) => { const el = document.getElementById(id); if (el) el.addEventListener('change', () => { FC[k] = numV ? num(el.value) : el.value; render() }) };
      bind('fcLook', 'lookback', 1); bind('fcCover', 'cover', 1); bind('fcLead', 'lead', 1);
      bind('fcFilt', 'filter', 0); bind('fcDeadDays', 'deadDays', 1); bind('fcSeasonM', 'seasonMonth', 0);
    }

