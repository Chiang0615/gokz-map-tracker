const LJ_STORAGE_KEY = 'GOKZ_LJ_AUTO_RECORDS';
const STEAM_KEY = 'GOKZ_TRACKER_STEAM_ID';

let ljRecords = JSON.parse(localStorage.getItem(LJ_STORAGE_KEY)) || [];

// 页面初始化读取 Steam ID
const savedSteamId = localStorage.getItem(STEAM_KEY);
if (savedSteamId && document.getElementById('lj-steam-id')) {
    document.getElementById('lj-steam-id').value = savedSteamId;
}

function saveLjData() {
    localStorage.setItem(LJ_STORAGE_KEY, JSON.stringify(ljRecords));
    renderLjPage();
}

// 🌐 自动同步 Global 跳远记录 (换号彻底重置)
async function syncGlobalLjRecords() {
    const steamIdInput = document.getElementById('lj-steam-id').value.trim();
    if (!steamIdInput || !/^\d{17}$/.test(steamIdInput)) {
        alert('请输入正确的 17 位 Steam ID64！');
        return;
    }

    const btn = document.getElementById('btn-sync-lj');
    btn.disabled = true;
    btn.innerText = '正在清除旧数据并尝试同步...';
    
    localStorage.setItem(STEAM_KEY, steamIdInput);

    const apiUrls = [
        `https://kztimerglobal.com/api/v2.0/jumpstats/records/top?steamid64=${steamIdInput}&limit=50`,
        `https://kztimerglobal.com/api/v2.0/jumpstats/records/top?steam_id=${steamIdInput}&limit=50`
    ];

    let success = false;

    for (const url of apiUrls) {
        try {
            const response = await fetch(url);
            if (!response.ok) continue;
            
            const data = await response.json();
            if (Array.isArray(data) && data.length > 0) {
                const apiRecords = data.map(item => ({
                    id: item.id || Date.now() + Math.random(),
                    jumpType: item.jump_type_str || item.jump_type || 'Longjump',
                    distance: parseFloat(item.distance || item.updated_distance || 0),
                    block: item.block || 0,
                    strafes: item.strafes || 0,
                    sync: item.sync || 0,
                    mode: item.mode || 'KZTimer'
                })).filter(r => r.distance > 0);

                if (apiRecords.length > 0) {
                    // 🚨 关键：覆盖上一个 Steam ID 的记录
                    ljRecords = apiRecords;
                    saveLjData();
                    alert(`成功拉取当前 Steam ID (${steamIdInput}) 的 ${ljRecords.length} 条跳远记录！`);
                    success = true;
                    break;
                }
            }
        } catch (e) {
            console.warn('API 尝试失败:', url, e);
        }
    }

    if (!success) {
        ljRecords = [];
        saveLjData();
        alert(`已切换至 Steam ID (${steamIdInput})，但未能自动获取到该账号的官方 LJ 纪录（旧数据已清空，可手动添加）。`);
    }

    btn.disabled = false;
    btn.innerText = '🌐 自动拉取 Global LJ 官方纪录';
}

// ➕ 手动输入跳远成绩
function addManualRecord() {
    const distInput = document.getElementById('manual-dist');
    const typeInput = document.getElementById('manual-type');
    
    const dist = parseFloat(distInput.value);
    const jumpType = typeInput.value.trim() || 'Longjump';

    if (isNaN(dist) || dist <= 0) {
        alert('请输入有效的跳远距离！');
        return;
    }

    ljRecords.unshift({
        id: Date.now(),
        jumpType: jumpType,
        distance: dist,
        block: 0,
        strafes: 0,
        sync: 0,
        mode: 'Manual'
    });

    distInput.value = '';
    saveLjData();
}

function deleteLjRecord(id) {
    if (confirm('确认删除此记录？')) {
        ljRecords = ljRecords.filter(r => r.id !== id);
        saveLjData();
    }
}

function renderLjPage() {
    const totalCount = ljRecords.length;
    let maxDistance = 0;
    let maxBlock = 0;
    let sumDistance = 0;

    ljRecords.forEach(r => {
        if (r.distance > maxDistance) maxDistance = r.distance;
        if (r.block > maxBlock) maxBlock = r.block;
        sumDistance += r.distance;
    });

    const avgDistance = totalCount ? (sumDistance / totalCount).toFixed(3) : '0.000';

    document.getElementById('lj-pb').innerText = maxDistance ? `${maxDistance.toFixed(3)} units` : '无记录';
    document.getElementById('lj-total-count').innerText = totalCount;
    document.getElementById('lj-block-max').innerText = maxBlock ? `${maxBlock}` : '0';
    document.getElementById('lj-avg').innerText = totalCount ? `${avgDistance} units` : '0.000 units';

    const listEl = document.getElementById('lj-history-list');
    listEl.innerHTML = '';

    if (totalCount === 0) {
        listEl.innerHTML = `<div style="color:var(--text-secondary); text-align:center; padding:20px;">暂无记录。可尝试自动拉取，或在上方手动添加你的极限距离！</div>`;
        return;
    }

    ljRecords.forEach(item => {
        const div = document.createElement('div');
        div.className = 'history-item';
        div.innerHTML = `
            <div>
                <span style="font-weight:700; color:#fff;">${item.jumpType}</span>
                <span class="mode-badge">${item.mode}</span>
                <div style="margin-top:4px;">
                    <span class="distance-tag">${item.distance.toFixed(3)} units</span>
                    ${item.block ? `<span style="color:var(--text-secondary); font-size:0.85rem; margin-left:12px;">Block: ${item.block} | Strafes: ${item.strafes} | Sync: ${item.sync}%</span>` : ''}
                </div>
            </div>
            <button class="btn-delete" onclick="deleteLjRecord(${item.id})">删除</button>
        `;
        listEl.appendChild(div);
    });
}

renderLjPage();