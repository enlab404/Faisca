/// <reference lib="webworker" />
import { verifica, type ParaVerificar } from './verifica';
onmessage = async (e: MessageEvent<ParaVerificar>) => postMessage(await verifica(e.data, andou => postMessage({ andou })));
