import {legacy} from './common.js';

// Previously shared demo URLs. Only resolve IDs still public for the original author.
const links:Record<string,[string,string,number[],string?][]>={
  '11111111-1111-1111-1111-111111111111':[
    ['cafe-tron-nang','Cà phê trốn nắng',[1,5],'ca-phe-thu-tha'],
    ['hen-ho-ngot-ngao','Hẹn hò ngọt ngào',[2,1],'ca-phe-thu-tha'],
    ['com-trua-sai-gon','Cơm trưa Sài Gòn',[3],'an-trua-quan-1'],
    ['goc-lam-viec','Góc làm việc yên tĩnh',[5,1],'ca-phe-thu-tha']
  ],
  '22222222-2222-2222-2222-222222222222':[
    ['an-khuya-sai-gon','Ăn khuya Sài Gòn',[4]],
    ['bua-sang-mon-nuoc','Bữa sáng món nước',[6]],
    ['cafe-cuoi-tuan','Cà phê cuối tuần',[1]]
  ]
};
export function legacyLinks(author:string,reviewed:string[],collections:{slug:string;placeIds:string[]}[]){
  return (links[author]??[]).map(([slug,title,ids,canonical])=>{
    const current=collections.find(c=>c.slug===canonical);
    const placeIds=ids.map(id=>legacy('bbbbbbb'+id))
      .filter(id=>reviewed.includes(id) && (!canonical || current?.placeIds.includes(id)));
    return {slug,title,placeIds};
  });
}
