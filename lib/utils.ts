export { cn } from "cn"


export function webhookCompiler(taskId:string) {
    const baseUrl = process.env.NEXT_PUBLIC_APP_URL
    const webhookUrl = `${baseUrl}/api/webhooks/system-tasks/${taskId}`

    return webhookUrl
}