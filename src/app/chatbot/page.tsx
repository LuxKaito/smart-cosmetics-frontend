import ChatbotWidget from "./ChatbotWidget";

export default function ChatbotPage() {
    return (
        <main className="flex h-dvh flex-col overflow-hidden bg-white [&_.overflow-y-auto]:[scrollbar-width:none] [&_.overflow-y-auto::-webkit-scrollbar]:hidden">
            <ChatbotWidget variant="page" />
        </main>
    );
}
