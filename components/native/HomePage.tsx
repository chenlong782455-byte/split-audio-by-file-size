import {SiteHeader,SiteFooter} from '../site/SiteChrome';
import {Container} from '../Layout';
import type {NativeRouteProps} from './registry';
import {uiStringsFor} from '../../lib/ui-strings';
import Splitter from './Splitter';
export default function HomePage(p:NativeRouteProps){return <><SiteHeader {...p}/><main id="main"><Container><h1>{p.content.h1}</h1><p>{p.content.heroText}</p><div id="splitter"><Splitter ui={uiStringsFor('en')}/></div>{p.content.sections.map(s=><section key={s.id} id={s.id}><h2>{s.title}</h2><p>{s.body}</p></section>)}<a href="#splitter">Split a recording</a></Container></main><SiteFooter {...p}/></>}
