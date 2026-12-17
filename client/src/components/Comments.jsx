import { useCallback, useState } from 'react';
import { Lock, MessageSquare, Send, Trash2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useApiData } from '../hooks/useApiData';
import { ErrorMessage, Modal, RelativeTime, Skeleton } from './Common';
import { initials } from '../utils/tickets';

const MAX = 2000;

export default function Comments({ ticketId, status, onCountChange }) {
  const { api, user } = useAuth();
  const { data, setData, error: loadError, reload } = useApiData(`/tickets/${ticketId}/comments`);
  const comments = data?.comments || [];
  const [body, setBody] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [pendingDelete, setPendingDelete] = useState(null);
  const closed = status === 'Closed';
  const closeDelete = useCallback(() => setPendingDelete(null), []);

  async function send(e) {
    e?.preventDefault();
    const text = body.trim();
    if (!text) {
      setError('Write a comment before sending.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const { comment } = await api(`/tickets/${ticketId}/comments`, {
        method: 'POST',
        body: { body: text },
      });
      setData((d) => ({ comments: [...(d?.comments || []), comment] }));
      setBody('');
      onCountChange?.(1);
    } catch (err) {
      setError(err.errors?.map((i) => i.message).join(' ') || err.message);
    } finally {
      setBusy(false);
    }
  }
  async function remove() {
    const id = pendingDelete._id;
    setBusy(true);
    setError('');
    try {
      await api(`/tickets/${ticketId}/comments/${id}`, { method: 'DELETE' });
      setData((d) => ({ comments: d.comments.filter((c) => c._id !== id) }));
      onCountChange?.(-1);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
      setPendingDelete(null);
    }
  }

  return (
    <section className="panel comments-panel" aria-labelledby="conversation-title">
      <div className="panel-heading">
        <div>
          <h3 id="conversation-title">Conversation</h3>
          <p>
            {comments.length
              ? `${comments.length} ${comments.length === 1 ? 'message' : 'messages'} between requester and support`
              : 'Ask a question or share an update with the support team'}
          </p>
        </div>
        <MessageSquare size={20} className="muted" />
      </div>
      <ErrorMessage message={loadError} retry={reload} />
      {!data && !loadError && <Skeleton rows={2} />}
      {data && comments.length === 0 && (
        <p className="comments-empty">No messages yet. Start the conversation below.</p>
      )}
      {comments.length > 0 && (
        <ol className="comment-list">
          {comments.map((c) => {
            const own = c.author === user.id;
            const support = c.authorRole === 'admin';
            return (
              <li key={c._id} className={`comment ${own ? 'comment-own' : ''}`}>
                <span className={`avatar ${support ? 'avatar-support' : ''}`}>
                  {initials(c.authorName)}
                </span>
                <div className="comment-bubble">
                  <div className="comment-head">
                    <strong>{own ? 'You' : c.authorName}</strong>
                    {support && <span className="role-chip">Support</span>}
                    <span className="comment-time">
                      <RelativeTime value={c.createdAt} />
                    </span>
                    {(own || user.role === 'admin') && (
                      <button
                        className="icon-button comment-delete"
                        aria-label="Delete comment"
                        title="Delete comment"
                        onClick={() => setPendingDelete(c)}
                        disabled={busy}
                      >
                        <Trash2 size={15} />
                      </button>
                    )}
                  </div>
                  <p className="comment-body">{c.body}</p>
                </div>
              </li>
            );
          })}
        </ol>
      )}
      {closed ? (
        <div className="comments-closed">
          <Lock size={16} /> This ticket is closed. Reopen it to continue the conversation.
        </div>
      ) : (
        <form className="comment-form" onSubmit={send} noValidate>
          <label htmlFor="comment-body" className="sr-only">
            Write a message
          </label>
          <textarea
            id="comment-body"
            rows={3}
            value={body}
            maxLength={MAX}
            placeholder={
              user.role === 'admin' ? 'Reply to the requester…' : 'Add details or ask a question…'
            }
            onChange={(e) => {
              setBody(e.target.value);
              if (error) setError('');
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) send(e);
            }}
            aria-invalid={Boolean(error)}
            disabled={busy}
          />
          <ErrorMessage message={error} />
          <div className="comment-actions">
            <small>
              {body.length}/{MAX} · Ctrl + Enter to send
            </small>
            <button className="button primary small" disabled={busy || !body.trim()}>
              <Send size={15} /> {busy ? 'Sending…' : 'Send'}
            </button>
          </div>
        </form>
      )}
      {pendingDelete && (
        <Modal title="Delete this comment?" onClose={closeDelete} busy={busy}>
          <p>The message will be removed for everyone on this ticket.</p>
          <div className="modal-actions">
            <button className="button secondary" onClick={closeDelete} disabled={busy}>
              Cancel
            </button>
            <button className="button danger" onClick={remove} disabled={busy}>
              {busy ? 'Deleting…' : 'Delete comment'}
            </button>
          </div>
        </Modal>
      )}
    </section>
  );
}
