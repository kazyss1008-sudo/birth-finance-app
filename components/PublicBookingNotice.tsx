import styles from './Tickets.module.css';
export function PublicBookingNotice({performanceId}:{performanceId:string}){
 if(performanceId!=='3')return null;
 return <p className={styles.performanceNotice}>グリーンフェスタツアーチケットをご利用のお客様はお手数ですが、<a href="mailto:tac.birth2003@gmail.com">tac.birth2003@gmail.com</a>までメールにてご予約のご連絡をお願いいたします。</p>;
}
