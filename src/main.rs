//! Native pixel pipeline. All input is bounded, in memory and supplied on stdin.
use std::io::{self,Read,Write};

fn palette(rgb:&[u8])->[u8;3] {
    let mut bins=[[0u32;4];512];
    for px in rgb.chunks_exact(3) {
        let index=px.iter().fold(0usize,|a,&v|a*8+(v as usize>>5));
        let slot=&mut bins[index];
        for i in 0..3 {slot[i]+=px[i] as u32;}
        slot[3]+=1;
    }
    let top=bins.iter().max_by_key(|b|b[3]).unwrap();
    std::array::from_fn(|i|(top[i]/top[3].max(1)) as u8)
}

fn erase(p:&mut [u8],w:usize,h:usize,rect:&[usize]){
    let (x,y,r,b)=(rect[0],rect[1],rect[2],rect[3]);
    if x>=r||y>=b||r>w||b>h{return}
    // Blend opposing edges to clear lettering on plain and gradient backgrounds.
    let l=x.saturating_sub(2);
    let t=y.saturating_sub(2);
    let right=(r+1).min(w-1);
    let bottom=(b+1).min(h-1);
    for j in y..b{
        for i in x..r{
            for c in 0..3{
                let at=|a:usize,d:usize|p[(d*w+a)*3+c] as usize;
                let across=(at(l,j)*(r-i)+at(right,j)*(i-x))/(r-x);
                let down=(at(i,t)*(b-j)+at(i,bottom)*(j-y))/(b-y);
                p[(j*w+i)*3+c]=((across+down)/2) as u8;
            }
        }
    }
}
fn render(input:&mut [u8])->Option<([u8;3],&[u8])>{
    let end=input.iter().take(2048).position(|&v|v==10)?;
    let args:Vec<usize>=std::str::from_utf8(&input[..end]).ok()?.split_whitespace()
        .map(str::parse).collect::<Result<_,_>>().ok()?;
    let [w,h,filter,boxes @ ..]=args.as_slice() else{return None};
    let (w,h)=(*w,*h);
    let p=&mut input[end+1..];
    if !(1..=2400).contains(&w)||!(1..=2400).contains(&h)||p.len()!=w*h*3||
       boxes.len()%4!=0||boxes.len()>80||*filter>3{return None}
    for rect in boxes.chunks_exact(4){erase(p,w,h,rect)}
    for px in p.chunks_exact_mut(3){
        let gray=(54*px[0] as i32+183*px[1] as i32+19*px[2] as i32)/256;
        for (i,v) in px.iter_mut().enumerate(){
            let a=*v as i32;
            *v=match filter {
                1=>gray,
                2=>a+[16,4,-14][i],
                3=>((a-128)*115/100+128)+(a-gray)/5,
                _=>a
            }.clamp(0,255) as u8
        }
    }
    Some((palette(p),p))
}
fn main()->io::Result<()>{
    let mut bytes=Vec::new();
    io::stdin().take(17_300_000).read_to_end(&mut bytes)?;
    let Some((color,data))=render(&mut bytes) else{std::process::exit(2)};
    let mut out=io::stdout().lock();
    out.write_all(&color)?;
    out.write_all(data)
}
#[cfg(test)]
mod tests{
    use super::*;
    #[test] fn gray(){let mut v=b"1 1 1\n\xff\0\0".to_vec();assert_eq!(render(&mut v).unwrap().0,[53;3]);}
    #[test] fn rejects_bad_dimensions(){assert!(render(&mut b"100000 0 0\n".to_vec()).is_none());}
    #[test] fn clean(){let mut v=b"3 3 0 1 1 2 2\n".to_vec();v.extend([45;27]);let n=v.len();v[n-15]=255;assert_eq!(render(&mut v).unwrap().1,&[45;27]);}
}
