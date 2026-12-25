#!/usr/bin/env node
/**
 * 耳语小窝 · 积压来信提醒定时任务脚本（用于 CloudBase 云函数 V2 环境）
 *
 * CloudBase 云函数 V2 暂不支持定时触发器，请在任意外部定时器（云托管定时任务、
 * 你自己的服务器 crontab、GitHub Actions schedule 等）每天调用一次本脚本：
 *
 *   node tools/reminder-scheduler.js scheduled
 *
 * 需要以下环境变量（不要把值写进仓库）：
 *   CLOUDBASE_ENV_ID     云环境 ID（例如 xiaowo-xxxxxxxx）
 *   CLOUDBASE_API_KEY    在 CloudBase 控制台创建的 API Key（仅服务端保存）
 *   REMINDER_ADMIN_KEY   与 reminder 云函数相同的提醒口令
 *   REMINDER_ACTION      可选：scheduled（默认，带每日去重）/ runNow（手动真实执行）/ dryRun（只演练）
 *
 * 示例 crontab（每天 20:00 执行）：
 *   0 20 * * * CLOUDBASE_ENV_ID=xxx CLOUDBASE_API_KEY=xxx REMINDER_ADMIN_KEY=xxx /usr/bin/node /path/to/whisper-nest/tools/reminder-scheduler.js scheduled >> /var/log/whisper-reminder.log 2>&1
 */
'use strict';

const envId = String(process.env.CLOUDBASE_ENV_ID || '').trim();
const apiKey = String(process.env.CLOUDBASE_API_KEY || '').trim();
const adminKey = String(process.env.REMINDER_ADMIN_KEY || '').trim();
const action = String(process.env.REMINDER_ACTION || process.argv[2] || 'scheduled').trim();
const allowed = ['scheduled', 'runNow', 'dryRun'];

function fail(message, code) {
  console.error(`[reminder-scheduler] ${message}`);
  process.exit(code || 1);
}

if (!envId) fail('缺少 CLOUDBASE_ENV_ID 环境变量');
if (!apiKey) fail('缺少 CLOUDBASE_API_KEY 环境变量');
if (!adminKey) fail('缺少 REMINDER_ADMIN_KEY 环境变量');
if (allowed.indexOf(action) < 0) fail(`未知 action：${action}（可选 scheduled / runNow / dryRun）`);

const url = `https://${envId}.api.tcloudbasegateway.com/v1/functions/reminder`;

async function main() {
  const response = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ action, adminKey })
  });
  const text = await response.text();
  let data;
  try {
    data = JSON.parse(text);
  } catch (err) {
    data = null;
  }
  if (!response.ok || !data || data.ok !== true) {
    const detail = data ? JSON.stringify(data).slice(0, 800) : text.slice(0, 800);
    fail(`调用失败（HTTP ${response.status}）：${detail}`);
  }
  const s = data.data || {};
  console.log(
    JSON.stringify(
      {
        ranAt: s.ranAt,
        mode: s.mode,
        templateConfigured: s.templateConfigured,
        backlogHours: s.backlogHours,
        backlogLetters: s.backlogLetters,
        recipients: s.recipients,
        sent: s.sent,
        skippedRecent: s.skippedRecent,
        skippedDuplicate: s.skippedDuplicate,
        skippedTemplate: s.skippedTemplate,
        skippedNoQuota: s.skippedNoQuota,
        failed: s.failed,
        items: s.items
      },
      null,
      2
    )
  );
}

main().catch((err) => fail(`请求异常：${err && (err.message || err)}`));
