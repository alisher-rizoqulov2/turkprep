import { useEffect, useState } from 'react';
import { api } from '../../api';
import { Badge, Empty, Field, Form, Loading, Modal, PageHead, useLoad } from '../../ui';

type Thread = { id: string; login: string; adminUnread: boolean };
type Message = { id: string; fromAdmin: boolean; text: string };

function Conversation({ thread, onRead }: { thread: Thread; onRead: () => void }) {
  const [messages, setMessages] = useState<Message[]>();
  const [error, setError] = useState('');
  const url = `/support/threads/${thread.id}`;

  async function read() {
    const next = await api<{ messages: Message[] }>('POST', url + '/read');
    setMessages(next.messages);
    setError('');
    onRead();
  }

  useEffect(() => {
    const update = () => void read().catch((e: Error) => setError(e.message));
    update();
    const timer = window.setInterval(update, 15000);
    return () => window.clearInterval(timer);
  }, [url]);

  if (!messages) return <Loading error={error} />;

  return (
    <div className="stack">
      {error && <p className="error">{error}</p>}
      {messages.map((message) => (
        <div className="question" key={message.id}>
          <b>{message.fromAdmin ? 'Markaz admini' : thread.login}</b>
          <span style={{ overflowWrap: 'anywhere', whiteSpace: 'pre-wrap' }}>{message.text}</span>
        </div>
      ))}
      <Form resetOnSuccess submit="Javob yuborish" onSubmit={async ({ text }) => {
        await api('POST', url + '/message', { text });
        await read();
      }}>
        <label><span>Javob</span><textarea name="text" rows={3} required maxLength={1000} /></label>
      </Form>
    </div>
  );
}

export function Support() {
  const { data, error, reload } = useLoad<Thread[]>('/support/threads');
  const announcements = useLoad<{ id: string; title: string; text: string }[]>('/notices/center');
  const [current, setCurrent] = useState<Thread | null>(null);

  useEffect(() => {
    const timer = window.setInterval(() => void reload(), 15000);
    return () => window.clearInterval(timer);
  }, [reload]);

  return (
    <>
      <PageHead title="Chatlar" sub="Kirishda yordam so‘ragan o‘quvchilarning xabarlari" />
      <section className="card pad stack" style={{ marginBottom: 16 }}>
        <h2>Markazga e’lon</h2>
        <Form resetOnSuccess submit="E’lon yuborish" onSubmit={async ({ title, text }) => {
          await api('POST', '/notices/center', { title, text });
          await announcements.reload();
        }}>
          <Field label="Sarlavha" name="title" required maxLength={120} />
          <label><span>Xabar</span><textarea name="text" rows={3} required maxLength={1500} /></label>
        </Form>
        {!announcements.data ? <Loading error={announcements.error} /> : announcements.data.slice(0, 5).map((item) => (
          <div className="question" key={item.id}><b>{item.title}</b><span style={{ overflowWrap: 'anywhere' }}>{item.text}</span></div>
        ))}
      </section>
      <h2 style={{ marginBottom: 12 }}>Kirish bo‘yicha suhbatlar</h2>
      {!data ? <Loading error={error} /> : data.length === 0 ? <Empty title="Hozircha xabar yo‘q" /> : (
        <div className="card pad stack">
          {data.map((thread) => (
            <div className="row between" key={thread.id}>
              <div className="row"><b>{thread.login}</b>{thread.adminUnread && <Badge tone="amber">Yangi</Badge>}</div>
              <button className="ghost small" onClick={() => setCurrent(thread)}>Suhbatni ochish</button>
            </div>
          ))}
        </div>
      )}
      {current && (
        <Modal title={current.login} onClose={() => { setCurrent(null); void reload(); }}>
          <Conversation key={current.id} thread={current} onRead={() => void reload()} />
        </Modal>
      )}
    </>
  );
}
