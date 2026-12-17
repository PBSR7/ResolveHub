import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Info } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import TicketForm from '../components/TicketForm';
import { useDocumentTitle } from '../hooks/useApiData';
export default function NewTicket() {
  const { api } = useAuth();
  const navigate = useNavigate();
  useDocumentTitle('New ticket');
  async function save(values) {
    const { ticket } = await api('/tickets', { method: 'POST', body: values });
    navigate(`/tickets/${ticket._id}`, {
      state: { message: 'Ticket created successfully.' },
      replace: true,
    });
  }
  return (
    <>
      <Link className="back-link" to="/tickets">
        <ArrowLeft size={17} /> Back to tickets
      </Link>
      <div className="page-heading">
        <div>
          <h1>Create a ticket</h1>
          <p>Describe the problem clearly and the support team will pick it up.</p>
        </div>
      </div>
      <div className="detail-grid">
        <section className="panel form-panel">
          <div className="panel-heading">
            <div>
              <h3>Ticket information</h3>
              <p>Fields marked * are required.</p>
            </div>
          </div>
          <TicketForm onSave={save} onCancel={() => navigate('/tickets')} />
        </section>
        <aside className="panel tips-panel">
          <span className="tip-icon">
            <Info size={23} />
          </span>
          <h3>Before you submit</h3>
          <p>Give your request a clear title and describe what went wrong.</p>
          <ul>
            <li>Choose the most relevant category.</li>
            <li>Use urgent priority only for critical issues.</li>
            <li>Never include passwords or sensitive information.</li>
          </ul>
          <p>New tickets start with Open status.</p>
        </aside>
      </div>
    </>
  );
}
