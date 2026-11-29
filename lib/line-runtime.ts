export function lineRuntimeStatus(){
 const sendReady=!!process.env.LINE_CHANNEL_ACCESS_TOKEN?.trim();
 const webhookReady=!!process.env.LINE_CHANNEL_SECRET?.trim();
 const automaticReady=sendReady&&webhookReady&&!!process.env.CRON_SECRET?.trim()&&process.env.SCHEDULE_CRON_OWNER==='finance';
 return {sendReady,webhookReady,automaticReady};
}
