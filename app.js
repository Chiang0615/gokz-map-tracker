const STORAGE_KEY = 'GOKZ_CLEAN_MAP_TRACKER';
const STEAM_KEY = 'GOKZ_TRACKER_STEAM_ID';

const defaultMapLibrary = [
    { id: 'kz_bhop_badges', name: 'kz_bhop_badges', tier: 1, status: 'NONE', proPb: null, kztPb: null, proDate: null, kztDate: null, proPoints: 0, kztPoints: 0, isValidated: true },
    { id: 'kz_giantbean', name: 'kz_giantbean', tier: 1, status: 'NONE', proPb: null, kztPb: null, proDate: null, kztDate: null, proPoints: 0, kztPoints: 0, isValidated: true },
    { id: 'bkz_kartrider', name: 'bkz_kartrider', tier: 1, status: 'NONE', proPb: null, kztPb: null, proDate: null, kztDate: null, proPoints: 0, kztPoints: 0, isValidated: true },
    { id: 'kz_11735', name: 'kz_11735', tier: 1, status: 'NONE', proPb: null, kztPb: null, proDate: null, kztDate: null, proPoints: 0, kztPoints: 0, isValidated: true },
    { id: 'kz_bhop_sakura', name: 'kz_bhop_sakura', tier: 2, status: 'NONE', proPb: null, kztPb: null, proDate: null, kztDate: null, proPoints: 0, kztPoints: 0, isValidated: true }
];

let mapRecords = JSON.parse(localStorage.getItem(STORAGE_KEY)) || defaultMapLibrary;

// 读取已保存 Steam ID
const savedSteamId = localStorage.getItem(STEAM_KEY);
if (savedSteamId && document.getElementById('steam-id')) {
    document.getElementById('steam-id').value = savedSteamId;
}

function saveData() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(mapRecords));
    render();
}

function formatSeconds(secs) {
    if (!secs && secs !== 0) return '-';
    if (typeof secs === 'string') return secs;
    const m = Math.floor(secs / 60);
    const s = (secs % 60).toFixed(2);
    return `${m > 0 ? m + 'm ' : ''}${s < 10 && m > 0 ? '0' : ''}${s}s`;
}

function formatDate(isoString) {
    if (!isoString) return '';
    const d = new Date(isoString);
    if (isNaN(d.getTime())) return '';
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}

// 🎬 快捷视频搜索导航工具函数
function openVideoSearch(mapName, platform) {
    const query = encodeURIComponent(`GOKZ ${mapName}`);
    let url = '';
    if (platform === 'bilibili') {
        url = `https://search.bilibili.com/all?keyword=${query}`;
    } else if (platform === 'youtube') {
        url = `https://www.youtube.com/results?search_query=${query}`;
    }
    if (url) window.open(url, '_blank');
}

// 🌐 1. 拉取 Global 全量官方地图
async function fetchAllGlobalMaps() {
    const btn = document.getElementById('btn-sync-maps');
    btn.disabled = true;
    btn.innerText = '正在从 GlobalKZ 数据库请求全量地图...';

    try {
        const response = await fetch('https://kztimerglobal.com/api/v2.0/maps?is_validated=true&limit=2000');
        if (!response.ok) throw new Error('网络请求错误');
        const globalMaps = await response.json();

        globalMaps.forEach(gMap => {
            const id = gMap.name.toLowerCase();
            let mapItem = mapRecords.find(m => m.id === id);

            if (!mapItem) {
                mapItem = {
                    id: id,
                    name: gMap.name,
                    tier: gMap.difficulty || 2,
                    status: 'NONE',
                    proPb: null,
                    kztPb: null,
                    proDate: null,
                    kztDate: null,
                    proPoints: 0,
                    kztPoints: 0,
                    isValidated: true
                };
                mapRecords.push(mapItem);
            } else {
                mapItem.tier = gMap.difficulty || mapItem.tier;
                mapItem.isValidated = true;
            }
        });

        saveData();
        alert(`同步完成！目前看板库内共收录 ${mapRecords.length} 张官方地图！`);
    } catch (err) {
        console.error(err);
        alert('获取地图列表失败，请检查网络！');
    } finally {
        btn.disabled = false;
        btn.innerText = '🌐 同步 kzgo.eu 全量官方地图库';
    }
}

// ⚡ 2. 同步个人成绩
async function syncUserRecords() {
    const steamId = document.getElementById('steam-id').value.trim();
    if (!steamId || !/^\d{17}$/.test(steamId)) {
        alert('请输入有效的 17 位 Steam ID64！');
        return;
    }

    const btn = document.getElementById('btn-sync-user');
    btn.disabled = true;
    btn.innerText = '正在清除旧数据并拉取新记录...';
    localStorage.setItem(STEAM_KEY, steamId);

    try {
        const [proRes, kztRes] = await Promise.all([
            fetch(`https://kztimerglobal.com/api/v2.0/records/top?steamid64=${steamId}&has_teleports=false&stage=0&limit=1000`),
            fetch(`https://kztimerglobal.com/api/v2.0/records/top?steamid64=${steamId}&has_teleports=true&stage=0&limit=1000`)
        ]);

        const proData = proRes.ok ? await proRes.json() : [];
        const kztData = kztRes.ok ? await kztRes.json() : [];

        mapRecords.forEach(map => {
            map.status = 'NONE';
            map.proPb = null;
            map.kztPb = null;
            map.proDate = null;
            map.kztDate = null;
            map.proPoints = 0;
            map.kztPoints = 0;
        });

        const userRecordMap = new Map();

        proData.forEach(p => {
            const id = p.map_name.toLowerCase();
            const date = formatDate(p.created_at || p.updated_at);
            userRecordMap.set(id, { name: p.map_name, proPb: formatSeconds(p.time), proDate: date, proPoints: p.points || 0 });
        });

        kztData.forEach(k => {
            const id = k.map_name.toLowerCase();
            const date = formatDate(k.created_at || k.updated_at);
            const existing = userRecordMap.get(id) || { name: k.map_name };
            existing.kztPb = formatSeconds(k.time);
            existing.kztDate = date;
            existing.kztPoints = k.points || 0;
            userRecordMap.set(id, existing);
        });

        userRecordMap.forEach((rec, id) => {
            let mapItem = mapRecords.find(m => m.id === id);
            if (!mapItem) {
                mapItem = { 
                    id, 
                    name: rec.name, 
                    tier: 2, 
                    status: 'NONE', 
                    proPb: null, 
                    kztPb: null, 
                    proDate: rec.proDate || null, 
                    kztDate: rec.kztDate || null,
                    proPoints: rec.proPoints || 0,
                    kztPoints: rec.kztPoints || 0,
                    isValidated: true
                };
                mapRecords.push(mapItem);
            }
            
            if (rec.proPb) {
                mapItem.proPb = rec.proPb;
                mapItem.proDate = rec.proDate;
                mapItem.proPoints = rec.proPoints || 0;
            }
            if (rec.kztPb) {
                mapItem.kztPb = rec.kztPb;
                mapItem.kztDate = rec.kztDate;
                mapItem.kztPoints = rec.kztPoints || 0;
            }

            if (mapItem.proPb && mapItem.kztPb) mapItem.status = 'BOTH';
            else if (mapItem.proPb) mapItem.status = 'PRO';
            else if (mapItem.kztPb) mapItem.status = 'KZT';
        });

        saveData();
        alert(`已成功切换并同步 Steam ID (${steamId}) 的个人成绩！`);
    } catch (e) {
        console.error(e);
        alert('同步失败，请检查网络！');
    } finally {
        btn.disabled = false;
        btn.innerText = '⚡ 同步个人 PB 通关纪录';
    }
}

function deleteMap(id) {
    if (confirm('确认从看板移除此地图？')) {
        mapRecords = mapRecords.filter(m => m.id !== id);
        saveData();
    }
}

function updateQuickStatus(id, newStatus) {
    const m = mapRecords.find(x => x.id === id);
    if (m) {
        m.status = newStatus;
        saveData();
    }
}

// 🪟 打开地图详情弹窗（包含视频攻略搜索入口）
function openMapModal(mapId) {
    const map = mapRecords.find(m => m.id === mapId);
    if (!map) return;

    const modal = document.getElementById('map-modal');
    const modalBody = document.getElementById('modal-body');
    const imgUrl = `https://raw.githubusercontent.com/KZGlobalTeam/map-images/public/images/${map.name}.jpg`;

    modalBody.innerHTML = `
        <div class="modal-header">
            <span class="modal-title">${map.name}</span>
            <span class="tier-badge tier-${map.tier}">Tier ${map.tier}</span>
        </div>
        <img src="${imgUrl}" alt="${map.name}" class="modal-img" onerror="this.onerror=null; this.src='https://via.placeholder.com/300x160/181b24/909bb0?text=No+Image';">
        
        <!-- 📺 攻略与 WR 参考视频搜索 -->
        <div style="margin: 10px 0; padding: 10px; background: rgba(255,255,255,0.05); borderRadius: 8px; textAlign: center;">
            <div style="font-size:0.85rem; color:#aaa; margin-bottom:8px;">🎬 快捷查看通关攻略 / WR 演示视频</div>
            <div style="display:flex; gap:10px; justify-content:center;">
                <button onclick="openVideoSearch('${map.name}', 'bilibili')" style="background:#00a1d6; color:#fff; border:none; padding:6px 12px; border-radius:4px; cursor:pointer; font-size:0.8rem; font-weight:bold;">
                    📺 Bilibili 搜索
                </button>
                <button onclick="openVideoSearch('${map.name}', 'youtube')" style="background:#ff0000; color:#fff; border:none; padding:6px 12px; border-radius:4px; cursor:pointer; font-size:0.8rem; font-weight:bold;">
                    ▶️ YouTube 搜索
                </button>
            </div>
        </div>

        <div class="modal-record-card pro">
            <div class="modal-record-title">⚡ PRO 最佳成绩</div>
            <div class="modal-record-time">${map.proPb || '尚未通关'}</div>
            <div class="modal-record-date">
                ${map.proDate ? `📅 通关日期：${map.proDate}` : '📅 暂无通关记录'}
            </div>
            <div class="modal-record-date" style="color:#ffa502;">
                ⭐ 得分：${map.proPoints ? map.proPoints + ' pts' : '0 pts'}
            </div>
        </div>

        <div class="modal-record-card kzt">
            <div class="modal-record-title">🔵 KZT 最佳成绩</div>
            <div class="modal-record-time">${map.kztPb || '尚未通关'}</div>
            <div class="modal-record-date">
                ${map.kztDate ? `📅 通关日期：${map.kztDate}` : '📅 暂无通关记录'}
            </div>
            <div class="modal-record-date" style="color:#1e90ff;">
                ⭐ 得分：${map.kztPoints ? map.kztPoints + ' pts' : '0 pts'}
            </div>
        </div>
    `;

    modal.style.display = 'flex';
}

function closeMapModal() {
    const modal = document.getElementById('map-modal');
    if (modal) modal.style.display = 'none';
}

window.addEventListener('click', function (event) {
    const modal = document.getElementById('map-modal');
    if (event.target === modal) closeMapModal();
});

window.addEventListener('keydown', function (event) {
    if (event.key === 'Escape' || event.key === 'Esc') closeMapModal();
});

function exportData() {
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(mapRecords, null, 2));
    const dlAnchor = document.createElement('a');
    dlAnchor.setAttribute("href", dataStr);
    dlAnchor.setAttribute("download", `gokz_records_${new Date().toISOString().slice(0,10)}.json`);
    document.body.appendChild(dlAnchor);
    dlAnchor.click();
    dlAnchor.remove();
}

function importData(event) {
    const file = event.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = function(e) {
        try {
            const imported = JSON.parse(e.target.result);
            if (Array.isArray(imported)) {
                mapRecords = imported;
                saveData();
                alert('数据导入成功！');
            }
        } catch (err) { alert('JSON 格式有误！'); }
    };
    reader.readAsText(file);
}

function updateStats() {
    const selectedTier = document.getElementById('filter-tier')?.value || 'ALL';

    const targetMaps = mapRecords.filter(m => {
        if (selectedTier === 'ALL') return true;
        return m.tier.toString() === selectedTier;
    });

    const total = targetMaps.length;
    let uncompleted = 0, pro = 0, kzt = 0;

    targetMaps.forEach(m => {
        if (m.status === 'NONE') uncompleted++;
        if (m.status === 'PRO' || m.status === 'BOTH') pro++;
        if (m.status === 'KZT' || m.status === 'BOTH') kzt++;
    });

    document.getElementById('stat-total').innerText = total;
    document.getElementById('stat-uncompleted').innerText = uncompleted;
    document.getElementById('stat-pro').innerText = pro;
    document.getElementById('stat-kzt').innerText = kzt;

    document.getElementById('stat-uncompleted-pct').innerText = total ? `占比 ${Math.round((uncompleted / total) * 100)}%` : '0%';
    document.getElementById('stat-pro-pct').innerText = total ? `完成率 ${Math.round((pro / total) * 100)}%` : '0%';
    document.getElementById('stat-kzt-pct').innerText = total ? `完成率 ${Math.round((kzt / total) * 100)}%` : '0%';
}

// 🎯 渲染主卡片
function render() {
    updateStats();
    
    const grid = document.getElementById('maps-grid');
    const searchKey = document.getElementById('filter-search').value.toLowerCase().trim();
    const selectedTier = document.getElementById('filter-tier').value;
    const statusFilter = document.getElementById('filter-status').value;
    const sortBy = document.getElementById('filter-sort').value;

    grid.innerHTML = '';

    let filtered = mapRecords.filter(map => {
        const matchSearch = map.name.toLowerCase().includes(searchKey);
        const matchTier = (selectedTier === 'ALL') || (map.tier.toString() === selectedTier);
        
        let matchStatus = true;
        if (statusFilter === 'NONE') {
            matchStatus = (map.status === 'NONE');
        } else if (statusFilter === 'COMPLETED') {
            matchStatus = (map.status !== 'NONE');
        } else if (statusFilter === 'HAS_POINTS') {
            const hasScored = (map.proPoints && map.proPoints > 0) || (map.kztPoints && map.kztPoints > 0);
            const isUncompletedValidated = (map.status === 'NONE' || map.status === 'PRO' || map.status === 'KZT') && (map.isValidated !== false);
            matchStatus = hasScored || isUncompletedValidated;
        } else if (statusFilter === 'ZERO_POINTS') {
            matchStatus = (map.status !== 'NONE') && (!map.proPoints || map.proPoints === 0) && (!map.kztPoints || map.kztPoints === 0);
        } else if (statusFilter !== 'ALL') {
            matchStatus = (map.status === statusFilter);
        }

        return matchSearch && matchTier && matchStatus;
    });

    filtered.sort((a, b) => {
        if (sortBy === 'TIER_ASC') return a.tier - b.tier;
        if (sortBy === 'TIER_DESC') return b.tier - a.tier;
        if (sortBy === 'STATUS_NONE') return (a.status === 'NONE' ? -1 : 1) - (b.status === 'NONE' ? -1 : 1);
        if (sortBy === 'NAME_ASC') return a.name.localeCompare(b.name);
        return 0;
    });

    if (filtered.length === 0) {
        grid.innerHTML = `<div class="empty-tip">🔍 暂无符合条件的地图 (当前筛选: Tier ${selectedTier})</div>`;
        return;
    }

    filtered.forEach(map => {
        const card = document.createElement('div');
        card.className = `map-card status-${map.status}`;

        const statusText = {
            'NONE': '❌ 尚未通关',
            'PRO': '⚡ 仅 PRO 通关',
            'KZT': '🔵 仅 KZT 通关',
            'BOTH': '🏆 PRO+KZT 双通'
        }[map.status];

        const imgUrl = `https://raw.githubusercontent.com/KZGlobalTeam/map-images/public/images/${map.name}.jpg`;

        card.innerHTML = `
            <!-- 🖼️ 点击图片弹窗 -->
            <div class="map-img-box" style="cursor: pointer;" onclick="openMapModal('${map.id}')">
                <img src="${imgUrl}" alt="${map.name}" class="map-img" loading="lazy" onerror="this.onerror=null; this.src='https://via.placeholder.com/300x160/181b24/909bb0?text=No+Image';">
            </div>

            <div style="padding: 12px 0 0 0;">
                <div class="card-top">
                    <!-- 🪟 点击地图名字弹窗 -->
                    <span class="map-name" style="cursor: pointer;" onclick="openMapModal('${map.id}')">
                        ${map.name}
                    </span>
                    <span class="tier-badge tier-${map.tier}">Tier ${map.tier}</span>
                </div>
                <div class="card-body">
                    <div class="record-row">
                        <span>PRO PB:</span>
                        <span class="record-time">${map.proPb || '未打通'}</span>
                    </div>
                    <div class="record-row" style="margin-top:6px;">
                        <span>KZT PB:</span>
                        <span class="record-time">${map.kztPb || '未打通'}</span>
                    </div>
                </div>

                <!-- 🎬 卡片底部快捷视频搜索按钮 -->
                <div style="display: flex; gap: 6px; margin-top: 10px;">
                    <button onclick="openVideoSearch('${map.name}', 'bilibili')" style="flex: 1; background: rgba(0, 161, 214, 0.15); color: #00a1d6; border: 1px solid rgba(0, 161, 214, 0.3); padding: 4px; border-radius: 4px; cursor: pointer; font-size: 0.75rem; font-weight: bold; transition: all 0.2s;">
                        📺 哔哩攻略
                    </button>
                    <button onclick="openVideoSearch('${map.name}', 'youtube')" style="flex: 1; background: rgba(255, 0, 0, 0.15); color: #ff4d4d; border: 1px solid rgba(255, 0, 0, 0.3); padding: 4px; border-radius: 4px; cursor: pointer; font-size: 0.75rem; font-weight: bold; transition: all 0.2s;">
                        ▶️ YT 演示
                    </button>
                </div>
            </div>

            <div style="margin-top:14px;">
                <span class="status-tag ${map.status}">${statusText}</span>
                <div class="card-bottom" style="margin-top:10px;">
                    <select onchange="updateQuickStatus('${map.id}', this.value)" style="font-size:0.8rem; padding:4px;">
                        <option value="NONE" ${map.status === 'NONE' ? 'selected' : ''}>标记未通关</option>
                        <option value="PRO" ${map.status === 'PRO' ? 'selected' : ''}>PRO</option>
                        <option value="KZT" ${map.status === 'KZT' ? 'selected' : ''}>KZT</option>
                        <option value="BOTH" ${map.status === 'BOTH' ? 'selected' : ''}>PRO + KZT</option>
                    </select>
                    <button class="btn-delete" onclick="deleteMap('${map.id}')">移除</button>
                </div>
            </div>
        `;
        grid.appendChild(card);
    });
}

render();
