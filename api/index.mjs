import {waitUntil} from '@vercel/functions';
import {notices} from '../cloud/room-notices.mjs';
import {getDatabase} from '../db/neon.mjs';
import {createCloudHandler} from '../cloud/handler.mjs';
const channel=notices();
export default createCloudHandler(getDatabase,{
 configured:()=>!!process.env.DATABASE_URL,
 push:channel&&{client:channel.client,wake:id=>waitUntil(channel.wake(id).catch(()=>console.warn('Room notification unavailable')))}
});
