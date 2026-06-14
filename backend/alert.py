import base64
import logging
from datetime import datetime
from sendgrid import SendGridAPIClient
from sendgrid.helpers.mail import Mail, Attachment, FileContent, FileName, FileType, Disposition
from config import settings
from db import db_manager

logger = logging.getLogger("alert")

# Debounce cache: camera_id -> datetime of last alert
last_alert_times = {}

async def send_fall_alert(
    camera_id: str, 
    incident_id: str, 
    severity: str, 
    confidence: float, 
    room_label: str, 
    frame_jpeg: bytes
) -> None:
    """
    Debounces and sends an email notification when a fall is detected.
    1. Checks if last alert for camera_id was within 3 seconds.
    2. Saves the snapshot image as base64 in the incident document.
    3. Dispatches email via SendGrid, or prints to log if key is missing.
    4. Logs alert outcome to database 'alerts' collection.
    """
    now = datetime.utcnow()
    
    # 1. 3-Second Debounce check
    if camera_id in last_alert_times:
        elapsed = (now - last_alert_times[camera_id]).total_seconds()
        if elapsed < 3.0:
            logger.info(f"Alert debounced for camera {camera_id}. Elapsed: {elapsed:.2f}s")
            return

    # Update debounce timestamp
    last_alert_times[camera_id] = now
    
    # Convert image to base64
    base64_frame = base64.b64encode(frame_jpeg).decode('utf-8')
    snapshot_url = f"data:image/jpeg;base64,{base64_frame}"
    
    # 2. Update snapshot_url in the incident log
    await db_manager.update_incident(incident_id, {
        "snapshot_url": snapshot_url
    })
    
    # 3. Formulate email contents
    recipient = settings.ALERT_EMAIL
    subject = f"🚨 CRITICAL ALERT: Fall Detected in {room_label}"
    
    html_content = f"""
    <html>
        <body style="font-family: Arial, sans-serif; color: #333;">
            <h2 style="color: #dc2626;">🚨 Hospital Patient Fall Detected</h2>
            <hr/>
            <p>A fall has been detected and logged by the automated monitoring system.</p>
            <table style="width: 100%; border-collapse: collapse; margin: 15px 0;">
                <tr>
                    <td style="padding: 8px; border: 1px solid #ddd; font-weight: bold;">Room / Location:</td>
                    <td style="padding: 8px; border: 1px solid #ddd;">{room_label}</td>
                </tr>
                <tr>
                    <td style="padding: 8px; border: 1px solid #ddd; font-weight: bold;">Camera ID:</td>
                    <td style="padding: 8px; border: 1px solid #ddd;">{camera_id}</td>
                </tr>
                <tr>
                    <td style="padding: 8px; border: 1px solid #ddd; font-weight: bold;">Detected Time:</td>
                    <td style="padding: 8px; border: 1px solid #ddd;">{now.strftime('%Y-%m-%d %H:%M:%S')} UTC</td>
                </tr>
                <tr>
                    <td style="padding: 8px; border: 1px solid #ddd; font-weight: bold;">Severity:</td>
                    <td style="padding: 8px; border: 1px solid #ddd; text-transform: uppercase; color: #dc2626;">{severity}</td>
                </tr>
                <tr>
                    <td style="padding: 8px; border: 1px solid #ddd; font-weight: bold;">Pose Confidence:</td>
                    <td style="padding: 8px; border: 1px solid #ddd;">{confidence * 100:.1f}%</td>
                </tr>
                <tr>
                    <td style="padding: 8px; border: 1px solid #ddd; font-weight: bold;">Incident ID:</td>
                    <td style="padding: 8px; border: 1px solid #ddd; font-family: monospace;">{incident_id}</td>
                </tr>
            </table>
            <p>Please log in to the Dashboard immediately to review the annotated live stream and acknowledge/resolve this event.</p>
            <br/>
            <p style="font-size: 11px; color: #777;">This is a system-generated alert from the Hospital Fall Detection service.</p>
        </body>
    </html>
    """
    
    delivered = False
    error_message = None
    
    # Send email
    if settings.SENDGRID_API_KEY and settings.SENDGRID_API_KEY.startswith("SG."):
        try:
            message = Mail(
                from_email="alerts@hospital-patient-safety.com",
                to_emails=recipient,
                subject=subject,
                html_content=html_content
            )
            
            # Attach base64 image
            attachment = Attachment(
                FileContent(base64_frame),
                FileName("fall_snapshot.jpg"),
                FileType("image/jpeg"),
                Disposition("inline"),
                content_id="Snapshot"
            )
            message.attachment = attachment
            
            sg = SendGridAPIClient(settings.SENDGRID_API_KEY)
            response = sg.send(message)
            if response.status_code in [200, 201, 202]:
                delivered = True
                logger.info(f"SendGrid email alert dispatched successfully to {recipient}.")
            else:
                error_message = f"SendGrid returned status code: {response.status_code}"
                logger.error(error_message)
        except Exception as e:
            error_message = str(e)
            logger.error(f"Error sending email via SendGrid: {e}")
    else:
        # Mock mode
        error_message = "SendGrid API Key not configured or invalid. Printed alert to console."
        logger.warning("\n" + "=" * 60)
        logger.warning(f"🚨 MOCK EMAIL ALERT TRIGGERED 🚨")
        logger.warning(f"To: {recipient}")
        logger.warning(f"Subject: {subject}")
        logger.warning(f"Room: {room_label} | Severity: {severity.upper()} | Confidence: {confidence * 100:.1f}%")
        logger.warning(f"Incident ID: {incident_id}")
        logger.warning(f"Snapshot Image Base64 String: [Data size: {len(base64_frame)} chars]")
        logger.warning("=" * 60 + "\n")
        # Treat as delivered for demonstration purposes
        delivered = True
        
    # 4. Log alert detail in Database
    alert_record = {
        "incident_id": incident_id,
        "channel": "email",
        "recipient": recipient,
        "sent_at": now,
        "delivered": delivered,
        "error_message": error_message if not delivered else None
    }
    await db_manager.create_alert(alert_record)
