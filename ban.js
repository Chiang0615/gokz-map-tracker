const BAN_API_URL = 'https://kztimerglobal.com/api/v2.0/bans?limit=100';
let globalBanList = [];

// 初始化加载 Ban 列表
async function fetchGlobalBans() {
    const tbody = document.getElementById('ban-table-body');
    try {
        const res = await fetch(BAN_API_URL);
        if (!res.ok) throw new Error('请求 Ban 列表失败');
        
        globalBanList = await res.json();
        renderBanTable(globalBanList);
    } catch (err) {
        console.error(err);
        tbody.innerHTML = `<tr><td colspan="5" style="text-align:center; color:#ff6b6b; padding:20px;">无法加载封禁数据，请检查网络联通性。</td></tr>`;
    }
}

// 渲染表格数据
function renderBanTable(list) {
    const tbody = document.getElementById('ban-table-body');
    tbody.innerHTML = '';

    if (!list || list.length === 0) {
        tbody.innerHTML = `<tr><td colspan="5" style="text-align:center; padding:20px; color:var(--text-secondary);">未查找到符合条件的封禁记录。</td></tr>`;
        return;
    }

    list.forEach(item => {
        const tr = document.createElement('tr');
        
        // 格式化时间与状态
        const isPermanent = !item.expires_on || item.expires_on.startsWith('9999');
        const expiresText = isPermanent 
            ? `<span class="ban-permanent">⛔ 永久封禁</span>` 
            : `<span class="ban-expired">${new Date(item.expires_on).toLocaleDateString()} 解封</span>`;

        const banDate = item.created_on ? new Date(item.created_on).toLocaleDateString() : '-';

        tr.innerHTML = `
            <td class="player-name">${item.player_name || '未知玩家'}</td>
            <td class="steam-id">${item.steamid64 || item.steam_id || '-'}</td>
            <td class="ban-reason">${item.notes || item.stats || '违反 KZ Rules'}</td>
            <td>${expiresText}</td>
            <td style="color:var(--text-secondary);">${banDate}</td>
        `;
        tbody.appendChild(tr);
    });
}

// 🔍 查询特定玩家/SteamID 封禁记录
async function searchPlayerBan() {
    const query = document.getElementById('ban-search-input').value.trim();
    const resultBox = document.getElementById('search-result-box');
    const btn = document.getElementById('btn-search-ban');

    if (!query) {
        alert('请输入玩家名字或 17 位 Steam ID64！');
        return;
    }

    btn.disabled = true;
    btn.innerText = '正在检索...';
    resultBox.innerHTML = '';

    try {
        let url = `https://kztimerglobal.com/api/v2.0/bans?limit=20`;
        
        // 如果输入的是 17 位 SteamID64
        if (/^\d{17}$/.test(query)) {
            url += `&steamid64=${query}`;
        } else {
            url += `&player_name=${encodeURIComponent(query)}`;
        }

        const res = await fetch(url);
        const data = await res.json();

        if (Array.isArray(data) && data.length > 0) {
            let html = `<div style="padding:12px; background:rgba(255, 71, 87, 0.15); border:1px solid #ff4757; border-radius:6px; color:#ff6b6b;">`;
            html += `⚠️ <b>检测到封禁记录！</b> 匹配到 ${data.length} 条记录：<br><ul style="margin-left:20px; margin-top:8px;">`;
            data.forEach(b => {
                html += `<li>玩家: <b>${b.player_name}</b> | 原因: ${b.notes || '违规'} | 状态: ${!b.expires_on || b.expires_on.startsWith('9999') ? '永久封禁' : '已解封/有期'}</li>`;
            });
            html += `</ul></div>`;
            resultBox.innerHTML = html;
        } else {
            resultBox.innerHTML = `<div style="padding:12px; background:rgba(46, 213, 115, 0.15); border:1px solid #2ed573; border-radius:6px; color:#2ed573;">✅ <b>未发现封禁记录</b>：目标玩家 (${query}) 账号状态正常。</div>`;
        }
    } catch (e) {
        console.error(e);
        resultBox.innerHTML = `<div style="color:#ff6b6b;">查询失败，请稍后重试。</div>`;
    } finally {
        btn.disabled = false;
        btn.innerText = '🔍 立即查询状态';
    }
}

// 列表过滤
function filterTable() {
    const key = document.getElementById('table-filter-input').value.toLowerCase().trim();
    const typeFilter = document.getElementById('filter-ban-type').value;

    const filtered = globalBanList.filter(item => {
        const nameMatch = (item.player_name || '').toLowerCase().includes(key);
        const idMatch = (item.steamid64 || '').includes(key);
        const reasonMatch = (item.notes || '').toLowerCase().includes(key);
        const matchText = nameMatch || idMatch || reasonMatch;

        const isPermanent = !item.expires_on || item.expires_on.startsWith('9999');
        let matchType = true;
        if (typeFilter === 'PERMANENT') matchType = isPermanent;
        if (typeFilter === 'EXPIRED') matchType = !isPermanent;

        return matchText && matchType;
    });

    renderBanTable(filtered);
}

fetchGlobalBans();