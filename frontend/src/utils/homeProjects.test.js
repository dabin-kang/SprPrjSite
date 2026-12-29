import { defaultHomeProjectKeys, homeProjectOptions, moveHomeProject, prepareHomeProjects, resolveHomeProjectView } from './homeProjects';

const rows = [
  { projectId: 5, slug:'ydimage',title:'월간이미지',status:1,imageUrl:'projects/image.png' },
  { projectId: 6, slug:'other',title:'다른 프로젝트',status:1,imageUrl:'https://example.com/thumb.jpg' },
  { projectId: 7, slug:'draft',title:'비공개',status:2 },
];
test('automatic selection matches the existing static-first three-card homepage', () => {
  expect(defaultHomeProjectKeys(rows)).toEqual(['changwon-biennale','bulmosan-goods','5']);
  expect(defaultHomeProjectKeys([{...rows[0],slug:'changwon-biennale'},rows[1]])).toEqual(['bulmosan-goods','5','6']);
});
test('manual selection resolves order, existing lantern link, and does not restore private projects', () => {
  const result=resolveHomeProjectView({projectKeys:['6','lantern-project','7'],projects:rows});
  expect(result.map(item=>item.id)).toEqual(['6','lantern-project']);
  expect(result[1].link).toBe('/lantern');
  expect(result[0].image).toBe('https://example.com/thumb.jpg');
  expect(resolveHomeProjectView({projectKeys:[],projects:rows})).toEqual([]);
});
test('manual mode validates three unique published projects and permits zero', () => {
  const options=homeProjectOptions(rows);
  expect(prepareHomeProjects({automatic:false,projectKeys:['5','lantern-project']},options).projectKeys).toEqual(['5','lantern-project']);
  expect(prepareHomeProjects({automatic:false,projectKeys:[]},options)).toEqual({automatic:false,projectKeys:[]});
  expect(prepareHomeProjects({automatic:true,projectKeys:['5']},options)).toEqual({automatic:true,projectKeys:[]});
  expect(()=>prepareHomeProjects({automatic:false,projectKeys:['7']},options)).toThrow();
  expect(()=>prepareHomeProjects({automatic:false,projectKeys:['5','5']},options)).toThrow();
  expect(()=>prepareHomeProjects({automatic:false,projectKeys:['5','6','lantern-project','bulmosan-goods']},options)).toThrow();
  expect(()=>prepareHomeProjects({automatic:false,projectKeys:['5','changwon-biennale']},homeProjectOptions([{...rows[0],slug:'changwon-biennale'}]))).toThrow();
});
test('can reorder selected projects with boundary checks', () => {
  expect(moveHomeProject(['5','6','lantern-project'],1,-1)).toEqual(['6','5','lantern-project']);
  expect(moveHomeProject(['5','6'],0,-1)).toEqual(['5','6']);
});
