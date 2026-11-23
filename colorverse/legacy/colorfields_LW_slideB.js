// JavaScript Document

function setup() {
   createCanvas(windowWidth, 1080);
	frameRate();
	background(17, 180, 190);
	
}

function draw() {
	
	cursor(CROSS);
	
	if(keyIsPressed == true){
	
		stroke(160);
		fill(17,154,mouseX);
	}else{
		fill(160);
		
	}
	
	if(key == 'l'){
		
		stroke(160);
		rect(40,40, mouseX, mouseY, 600);
	rect(800, 40, mouseX, mouseY, 600);
		
	}
  
  
if (key == 'a'){
  fill(17,180,mouseY);
  ellipse(200,700,mouseY,mouseX);
  ellipse(1100,700,mouseY,mouseX);
}
if (key == 's'){
  fill(mouseX,180,mouseY);
  ellipse(200,750,mouseX,mouseX);
  ellipse(1100,750,mouseY,mouseY);
}
if (key == 'd'){
  stroke(mouseY,10,80);
  fill(mouseX,80,mouseY);
  rect(mouseX,40,mouseX,mouseX,1000);
  rect(1100,500,mouseY,mouseY,1000);

}
if (key == 'd'){
  stroke(mouseY,10,80);
  fill(mouseX,80,mouseY);
  rect(200,400,mouseY,mouseY,mouseX);
  rect(100,400,mouseX,mouseY,mouseX);
}
if (key == 'f'){
  stroke(mouseY,10,80);
  fill(mouseX,145,mouseY);
  rect(200,550,mouseY,mouseY,400);
  rect(1100,550,mouseX,mouseX,400);
}
if (key == 'g'){
  stroke(mouseY,10,80);
  fill(120,135,mouseX);
  rect(mouseX,300,mouseX,mouseY,mouseY);
  rect(1100,300,mouseX,mouseY,mouseY);
}
if (key == 'h'){
  stroke(mouseY,10,mouseX);
  fill(120,mouseY,mouseX);
  rect(mouseY,350,mouseX,mouseY,800);
  rect(mouseX,350,mouseX,mouseY,mouseX);
}


if (key == 'j'){
  stroke(mouseY,10,80);
  fill(120,8,mouseX);
  rect(mouseX,mouseY,mouseY,500,600);
  rect(mouseY,350,mouseX,mouseY,600);
}
 
	
	for(var i = 0; i<=.1; i++){
    stroke(mouseX,255,45,mouseY);
    strokeWeight(.12);
    noFill();
    rect(random(width),random(height),mouseX,mouseY);
   
  }	
  
}

 function mousePressed() {
  loop();
}


function mouseReleased() {
  noLoop();
} 

function windowResized() {
  resizeCanvas(windowWidth, 1080, noRedraw)
}