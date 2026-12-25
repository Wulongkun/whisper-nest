/**
 * 耳语小窝 · reminder 云函数（CloudBase 云函数 V2）
 * 运行时：Node.js 24；依赖：@cloudbase/node-sdk 4.2.3
 *
 * 云函数 V2 暂不支持定时触发器，因此本函数由外部定时器通过 HTTP API / CLI 调用：
 *   { "action": "scheduled", "adminKey": "<口令>" }   // 正式定时触发，带最小间隔与每日去重
 *   { "action": "runNow", "adminKey": "<口令>" }      // 手动真实执行，忽略去重
 *   { "action": "dryRun", "adminKey": "<口令>" }      // 只演练，不发送
 * 口令取 REMINDER_ADMIN_KEY 环境变量（优先）或 config.adminKey。
 */
const tcb = require('@cloudbase/node-sdk');
const config = require('./config');

const app = tcb.init({ env: tcb.SYMBOL_CURRENT_ENV });
const db = app.database();
const _ = db.command;

const USERS = 'users';
const WHISPERS = 'whispers';
const HOUR = 60 * 60 * 1000;
const CST_OFFSET = 8 * HOUR;
const PAGE_SIZE = 100;
const DEFAULT_BACKLOG_HOURS = 24;
const DEFAULT_APP_ID = 'wx19f5508f952a21ef';

let collectionsReady = false;
let tokenCache = { value: '', expiresAt: 0 };

function ok(data) {
  return { ok: true, data };
}

function fail(code, message) {
  return { ok: false, code, message };
}

function errorText(err) {
  if (!err) return '';
  return `${err.code || ''} ${err.errCode || ''} ${err.message || ''} ${err.errMsg || ''}`;
}

async function ensureCollections() {
  if (collectionsReady) return;
  for (const name of [USERS, WHISPERS]) {
    try {
      const res = await db.createCollection(name);
      if (res && res.code && !/exist|already|duplicate|已存在/i.test(errorText(res))) {
        console.warn('[reminder] createCollection warning', name, res.code, res.message || '');
      }
    } catch (err) {
      if (!/exist|already|duplicate|已存在/i.test(errorText(err))) {
        console.warn('[reminder] createCollection skipped', name, errorText(err));
      }
    }
  }
  collectionsReady = true;
}

function pad2(value) {
  return value < 10 ? `0${value}` : `${value}`;
}

function dayKeyCST(timestamp) {
  const date = new Date(timestamp + CST_OFFSET);
  return `${date.getUTCFullYear()}${pad2(date.getUTCMonth() + 1)}${pad2(date.getUTCDate())}`;
}

function formatCST(timestamp) {
  const date = new Date(timestamp + CST_OFFSET);
  return `${date.getUTCFullYear()}年${date.getUTCMonth() + 1}月${date.getUTCDate()}日 ${pad2(
    date.getUTCHours()
  )}:${pad2(date.getUTCMinutes())}`;
}

function truncate(value, maxLength) {
  const chars = Array.from(String(value === undefined || value === null ? '' : value));
  if (chars.length <= maxLength) return chars.join('');
  return chars.slice(0, Math.max(1, maxLength - 1)).join('') + '…';
}

function fitField(key, value) {
  const name = String(key || '');
  if (name.indexOf('thing') === 0) return truncate(value, 20);
  if (name.indexOf('phrase') === 0) return truncate(value, 5);
  if (name.indexOf('name') === 0) return truncate(value, 10);
  if (name.indexOf('character_string') === 0) return truncate(value, 32);
  if (name.indexOf('number') === 0) {
    const digits = String(value).replace(/[^\d.]/g, '');
    return digits ? digits.slice(0, 32) : '0';
  }
  if (name.indexOf('time') === 0) return String(value).slice(0, 32);
  if (name.indexOf('date') === 0) return String(value).slice(0, 32);
  return truncate(value, 20);
}

function backlogHours() {
  const hours = Number(config.backlogHours);
  return isFinite(hours) && hours > 0 ? hours : DEFAULT_BACKLOG_HOURS;
}

function minIntervalMs() {
  const hours = Number(config.minIntervalHours);
  return (isFinite(hours) && hours >= 0 ? hours : 0) * HOUR;
}

function templateId() {
  return String(config.templateId || '').trim();
}

function adminKey() {
  return String(process.env.REMINDER_ADMIN_KEY || config.adminKey || '').trim();
}

function appId() {
  return process.env.WX_APPID || config.appId || DEFAULT_APP_ID;
}

function updatedCount(res) {
  if (!res) return 0;
  if (res.updated !== undefined) return Number(res.updated) || 0;
  if (res.stats && res.stats.updated !== undefined) return Number(res.stats.updated) || 0;
  return 0;
}

async function getUser(openid) {
  if (!openid) return null;
  try {
    const res = await db.collection(USERS).where({ _id: openid }).limit(1).get();
    return ((res && res.data) || [])[0] || null;
  } catch (err) {
    if (/DOCUMENT_NOT_FOUND|not found|does not exist|not exist|不存在/i.test(errorText(err))) return null;
    throw err;
  }
}

async function fetchBacklogLetters(cutoff) {
  const all = [];
  let offset = 0;
  for (let round = 0; round < 20; round += 1) {
    const res = await db
      .collection(WHISPERS)
      .where({ readAt: null, createdAt: _.lte(cutoff) })
      .orderBy('createdAt', 'asc')
      .skip(offset)
      .limit(PAGE_SIZE)
      .get();
    const docs = (res && res.data) || [];
    all.push(...docs);
    if (docs.length < PAGE_SIZE) break;
    offset += PAGE_SIZE;
  }
  return all;
}

function groupByRecipient(letters) {
  const groups = new Map();
  letters.forEach((letter) => {
    if (!letter || !letter.recipientOpenid) return;
    if (!groups.has(letter.recipientOpenid)) groups.set(letter.recipientOpenid, []);
    groups.get(letter.recipientOpenid).push(letter);
  });
  return groups;
}

function buildMessage(list, senderName, now) {
  const count = list.length;
  const title =
    count === 1 ? `${senderName} 的悄悄话在等你` : `${senderName} 给你留了 ${count} 封悄悄话`;
  const values = {
    title,
    count,
    time: formatCST(now),
    note: '点击拆开，别让心意等太久'
  };
  const fields = config.fields || {};
  const data = {};
  Object.keys(fields).forEach((name) => {
    const key = String(fields[name] || '').trim();
    if (!key) return;
    if (!(name in values)) return;
    data[key] = { value: fitField(key, values[name]) };
  });
  return { title, data };
}

async function recordAttempt(openid, fields) {
  try {
    await db.collection(USERS).doc(openid).update(fields);
  } catch (err) {
    console.warn('[reminder] failed to record reminder state', errorText(err));
  }
}

async function getAccessToken() {
  const secret = String(process.env.WX_APPSECRET || '').trim();
  if (!secret) return '';
  const now = Date.now();
  if (tokenCache.value && tokenCache.expiresAt > now + 60 * 1000) return tokenCache.value;
  try {
    const url =
      'https://api.weixin.qq.com/cgi-bin/token?grant_type=client_credential' +
      `&appid=${encodeURIComponent(appId())}&secret=${encodeURIComponent(secret)}`;
    const response = await fetch(url);
    const data = await response.json();
    if (!data.access_token) {
      const err = new Error(data.errmsg || '获取微信 access_token 失败');
      err.errCode = data.errcode || '';
      err.errMsg = data.errmsg || '';
      throw err;
    }
    tokenCache = {
      value: data.access_token,
      expiresAt: Date.now() + (Number(data.expires_in) || 7200) * 1000
    };
    return tokenCache.value;
  } catch (err) {
    console.warn('[reminder] getAccessToken failed', errorText(err));
    throw err;
  }
}

async function sendViaRest(payload) {
  const token = await getAccessToken();
  if (!token) throw new Error('WX_APPSECRET 未配置或 access_token 获取失败');
  const response = await fetch(
    `https://api.weixin.qq.com/cgi-bin/message/subscribe/send?access_token=${encodeURIComponent(token)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        touser: payload.touser,
        template_id: payload.templateId,
        page: payload.page,
        data: payload.data,
        miniprogram_state: payload.miniprogramState,
        lang: payload.lang || 'zh_CN'
      })
    }
  );
  const result = await response.json();
  if (result.errcode && Number(result.errcode) !== 0) {
    const err = new Error(result.errmsg || 'subscribeMessage.send failed');
    err.errCode = result.errcode;
    err.errMsg = result.errmsg || '';
    throw err;
  }
  return { result, via: 'rest' };
}

function pickOpenApiError(result) {
  if (!result) return null;
  const code =
    result.errCode !== undefined
      ? result.errCode
      : result.errcode !== undefined
        ? result.errcode
        : result.code;
  const message = result.errMsg || result.errmsg || result.message || '';
  if (code !== undefined && code !== null && String(code) !== '0') {
    const err = new Error(message || 'subscribeMessage.send failed');
    err.errCode = code;
    err.errMsg = message;
    return err;
  }
  return null;
}

async function sendViaOpenApi(payload) {
  if (typeof app.callWxOpenApi !== 'function') {
    throw new Error('当前 SDK 不支持 callWxOpenApi');
  }
  const response = await app.callWxOpenApi({
    apiName: 'subscribeMessage.send',
    apiOptions: {},
    requestData: {
      touser: payload.touser,
      template_id: payload.templateId,
      page: payload.page,
      data: payload.data,
      miniprogram_state: payload.miniprogramState,
      lang: payload.lang || 'zh_CN'
    }
  });
  const result = response && response.result ? response.result : response;
  const err = pickOpenApiError(result);
  if (err) throw err;
  return { result, via: 'openapi' };
}

async function sendSubscribeMessage(payload) {
  const mode = String(config.sendMode || 'auto');
  const hasSecret = !!String(process.env.WX_APPSECRET || '').trim();

  if ((mode === 'auto' || mode === 'rest') && hasSecret) {
    return sendViaRest(payload);
  }
  if (mode !== 'rest') {
    try {
      return await sendViaOpenApi(payload);
    } catch (err) {
      if (mode === 'openapi' || !hasSecret) throw err;
      console.warn('[reminder] callWxOpenApi failed, falling back to REST', errorText(err));
    }
  }
  if (hasSecret) return sendViaRest(payload);
  throw new Error('缺少微信发送凭证：请在 reminder 云函数环境变量中配置 WX_APPSECRET（AppSecret 只放服务端）');
}

async function runReminders(mode) {
  const dryRun = mode === 'dryRun';
  const manual = mode === 'manual';
  const now = Date.now();
  const hours = backlogHours();
  const cutoff = now - hours * HOUR;
  const tid = templateId();
  const enabled = !!tid;
  const dayKey = dayKeyCST(now);

  const letters = await fetchBacklogLetters(cutoff);
  const groups = groupByRecipient(letters);
  const summary = {
    ranAt: now,
    mode,
    dryRun,
    templateConfigured: enabled,
    backlogHours: hours,
    cutoff,
    backlogLetters: letters.length,
    recipients: groups.size,
    sent: 0,
    skippedRecent: 0,
    skippedDuplicate: 0,
    skippedTemplate: 0,
    skippedNoQuota: 0,
    failed: 0,
    items: []
  };

  const senderCache = new Map();
  async function senderNameOf(openid) {
    if (!openid) return 'TA';
    if (senderCache.has(openid)) return senderCache.get(openid);
    const profile = await getUser(openid);
    const name = (profile && profile.nickname) || 'TA';
    senderCache.set(openid, name);
    return name;
  }

  for (const [recipient, list] of groups.entries()) {
    const user = await getUser(recipient);
    const interval = minIntervalMs();
    if (!manual) {
      const lastAt = user && user.lastReminderAt ? Number(user.lastReminderAt) : 0;
      if (lastAt && interval > 0 && now - lastAt < interval) {
        summary.skippedRecent += 1;
        continue;
      }
    }

    const senderName = await senderNameOf(list[0].senderOpenid);
    const message = buildMessage(list, senderName, now);
    if (!Object.keys(message.data).length || !enabled) {
      summary.skippedTemplate += 1;
      continue;
    }

    if (dryRun) {
      summary.items.push({
        count: list.length,
        title: message.title,
        fields: Object.keys(message.data),
        page: config.page
      });
      if (summary.items.length >= 50) break;
      continue;
    }

    if (!manual) {
      // 同一收信人每天最多一条；占位失败说明同一天的另一次调度已抢先执行。
      const claimRes = await db
        .collection(USERS)
        .where({ _id: recipient, reminderDayKey: _.neq(dayKey) })
        .update({
          reminderDayKey: dayKey,
          lastReminderAt: now,
          lastReminderStatus: 'sending',
          lastReminderCount: list.length
        });
      if (!updatedCount(claimRes)) {
        summary.skippedDuplicate += 1;
        continue;
      }
    }

    try {
      const payload = {
        touser: recipient,
        templateId: tid,
        page: config.page || 'pages/inbox/inbox?tab=received&filter=unread',
        data: message.data,
        miniprogramState: config.miniprogramState || 'formal',
        lang: 'zh_CN'
      };
      const sent = await sendSubscribeMessage(payload);
      summary.sent += 1;
      summary.items.push({
        count: list.length,
        title: message.title,
        status: 'sent',
        via: sent.via
      });
      await recordAttempt(recipient, {
        reminderDayKey: dayKey,
        lastReminderAt: now,
        lastReminderStatus: 'sent',
        lastReminderSentAt: now,
        lastReminderCount: list.length,
        lastReminderError: ''
      });
    } catch (err) {
      const errCode = err && err.errCode !== undefined ? err.errCode : err && err.code ? err.code : '';
      const errMsg = String(
        (err && (err.errMsg || err.message || err.code || err.errCode)) || (err ? String(err) : 'unknown error')
      ).trim() || 'unknown error';
      const noQuota = errCode === 43101 || errCode === '43101' || /43101|user refuse|refuse/i.test(errMsg);
      if (noQuota) summary.skippedNoQuota += 1;
      else summary.failed += 1;
      console.warn('[reminder] send failed', errCode, errMsg);
      summary.items.push({
        count: list.length,
        title: message.title,
        status: noQuota ? 'not_subscribed' : 'failed',
        errCode: errCode || null,
        error: errMsg.slice(0, 180)
      });
      await recordAttempt(recipient, {
        reminderDayKey: dayKey,
        lastReminderAt: now,
        lastReminderStatus: noQuota ? 'not_subscribed' : 'failed',
        lastReminderCount: list.length,
        lastReminderError: String(errCode || '')
      });
    }
  }

  return summary;
}

exports.main = async (event) => {
  const evt = event || {};
  const action = evt.action;
  const expectedKey = adminKey();

  if (action !== 'dryRun' && action !== 'runNow' && action !== 'scheduled') {
    return fail('UNKNOWN_ACTION', '只支持 dryRun / runNow / scheduled');
  }
  if (!expectedKey || String(evt.adminKey || '') !== expectedKey) {
    return fail('FORBIDDEN', '缺少管理员口令，不能执行提醒任务');
  }

  const mode = action === 'dryRun' ? 'dryRun' : action === 'runNow' ? 'manual' : 'timer';
  try {
    await ensureCollections();
    return ok(await runReminders(mode));
  } catch (err) {
    console.error('[reminder] run failed', err);
    return fail('SERVER_ERROR', '提醒任务执行失败，请查看云函数日志');
  }
};
