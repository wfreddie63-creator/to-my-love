# To My 宝贝 — 双人恋爱网站

这是一个可部署到 Vercel 的静态网站原型，使用 Supabase Auth、Postgres、Realtime 和私有 Storage。

## 功能
- 邮箱注册 / 登录
- 创建恋爱空间、邀请码邀请另一半（每个账号只加入一个空间）
- 双人实时文字聊天
- 分享心情、写情书
- 私有情侣相册（照片只允许空间成员读取）

## 1. 创建 Supabase 项目
1. 在 https://supabase.com 创建项目。
2. 打开 SQL Editor，把 `supabase-schema.sql` 全部执行。
3. 打开 Storage，创建名为 `couple-photos` 的 **Private** bucket，文件大小限制建议设为 8MB。
4. 在 Project Settings → API 找到 Project URL 和 anon/public key（或 publishable key）。
5. 将它们填入 `config.js`。不要使用 `service_role` key。

## 2. 配置邮箱登录
在 Supabase Authentication → URL Configuration 中，稍后加入你的 Vercel 网站域名作为 Site URL 和 Redirect URL。
开发测试时也可以先按 Supabase 默认邮件验证流程操作。

## 3. 部署到 Vercel
1. 把整个文件夹上传到 GitHub 仓库。
2. 在 https://vercel.com 导入该仓库。
3. Framework Preset 选 Other，Build Command 留空，Output Directory 填 `.`。
4. 部署后，把 Vercel 域名加入 Supabase Authentication 的 Site URL 和 Redirect URLs。
5. 重新打开网站，注册账号。创建空间后把邀请码发给另一半，对方注册后输入邀请码加入。

## 重要说明
- `config.js` 中只放 Supabase URL 和 anon/publishable key；这类前端公钥依靠 RLS 保护数据。
- 绝对不要把 Supabase `service_role` key 放进浏览器代码或 GitHub。
- 邀请码是私密空间的邀请凭证，请不要公开张贴。
- 当前版本不含推送通知、语音/视频通话或密码找回界面。
- 这是起步版本；上线前建议启用邮箱验证、设置强密码，并用两个独立账号完整测试访问隔离。
