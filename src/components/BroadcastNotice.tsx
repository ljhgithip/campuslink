interface BroadcastNoticeProps {
  message: string;
}

export default function BroadcastNotice({ message }: BroadcastNoticeProps) {
  return (
    <div className="border-b border-yellow-300 bg-yellow-100 px-4 py-2 text-center text-xs leading-5 text-yellow-800">
      {message}
    </div>
  );
}
