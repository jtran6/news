import { defineClient } from '../../../framework/client/app.tsx';
import { news } from '../feature.ts';
import { NewsPage } from './news-page.tsx';

export default defineClient(news, NewsPage);
