require('dotenv').config();
const express = require('express');
const path = require('path');
const cors = require('cors');
const nodemailer = require('nodemailer');
const cron = require('node-cron');

const app = express();
app.use(cors());
app.use(express.static(path.join(__dirname, 'public')));
app.use(express.json());

const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST || 'smtp.gmail.com',
  port: Number(process.env.SMTP_PORT) || 465,
  secure: true,
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
  },
});

transporter.verify((error) => {
  if (error) {
    console.error('Errore connessione SMTP:', error);
  } else {
    console.log('Server SMTP pronto per inviare email reali.');
  }
});

function getCurrentDateTime() {
  return new Date().toLocaleString('ar-EG', {
    dateStyle: 'full',
    timeStyle: 'short',
  });
}

app.post('/api/notify/login', async (req, res) => {
  const { email, studentName } = req.body;
  if (!email) {
    return res.status(400).json({ ok: false, error: 'Indirizzo email mancante' });
  }
  const displayName = studentName || 'طالبنا العزيز';
  const dateTime = getCurrentDateTime();
  const mailOptions = {
    from: `"درس اليوم" <${process.env.SMTP_USER}>`,
    to: email,
    subject: 'تنبيه تسجيل دخول - درس اليوم',
    text: `مرحباً ${displayName}،\n\nتم تسجيل الدخول إلى حسابك في تطبيق درس اليوم.\n\nتفاصيل الدخول:\nالتاريخ والوقت: ${dateTime}\n\nإذا لم تكن أنت من قام بتسجيل الدخول، يرجى التواصل معنا فوراً.\n\nفريق درس اليوم:\n${process.env.SMTP_USER}`,
  };

  try {
    await transporter.sendMail(mailOptions);
    console.log(`Email di avviso login inviata a: ${email}`);
    return res.json({ ok: true, message: 'Email inviata con successo' });
  } catch (err) {
    console.error('Errore invio email login:', err);
    return res.status(500).json({ ok: false, error: err.message });
  }
});

async function sendPaymentReminderEmail({ email, studentName, reason, amount, dueDate }) {
  const mailOptions = {
       from: `"درس اليوم" <${process.env.SMTP_USER}>`,
    to: email,
    subject: 'تذكير بموعد الدفع - درس اليوم',
    text: `مرحباً ${studentName || 'طالبنا العزيز'}،\n\nنود تذكيركم بموعد الدفع المستحق في تطبيق درس اليوم.\n\nتفاصيل الدفع:\nالسبب: ${reason || 'القسط المستحق'}\nالمبلغ: ${amount || ''}\nتاريخ الاستحقاق: ${dueDate || ''}\n\nيرجى إتمام الدفع في الموعد المحدد، ولأي استفسار تواصلوا معنا.\n\nفريق درس اليوم:\n${process.env.SMTP_USER}`,
  };

  return transporter.sendMail(mailOptions);
}

app.post('/api/notify/payment-reminder', async (req, res) => {
  const { email, studentName, reason, amount, dueDate } = req.body;
  try {
    await sendPaymentReminderEmail({ email, studentName, reason, amount, dueDate });
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

cron.schedule('0 8 * * *', async ()=> {
  console.log('Controllo giornaliero scadenze pagamenti (-7 giorni)...');
});

const PORT = process.env.PORT || 3001;
app.listen(PORT, ()=> {
  console.log(`Backend درس اليوم attivo su http://localhost:${PORT}`);
});
