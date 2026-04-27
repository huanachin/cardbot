import java.util.Objects

class Student(val name: String, val age: Int)
interface OnClickListener{
    fun onClick()
}

class View{

    fun setOnClickListener(onClickListener: OnClickListener){
        onClickListener.onClick()
    }
}

open class MyClickListener: OnClickListener{
    override fun onClick() {
        println("My custom click")
    }
}

class MyClickListener1: OnClickListener{
    override fun onClick() {
        println("My custom click 44")
    }
}

class Employee{
    val age: Int = 0

    fun sayHello(){

    }
}

fun main(){
    val myView = View()
    val myListener = MyClickListener()
    val myClickListener = MyClickListener1()
    val employee = object {

        val age: Int = 0

        fun sayHello(){

        }
    }



    myView.setOnClickListener(object : OnClickListener {
        override fun onClick() {
            TODO("Not yet implemented")
        }
    })
}


class Room : OnClickListener {

    val mView = View()

     fun onCreate(){
       mView.setOnClickListener(this)
    }

    override fun onClick() {

    }
}